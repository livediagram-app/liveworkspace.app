"""Rebuilds the Remove Background model the editor ships
(liveworkspace/docs/specs/011-workbench/remove-background.md "The model").

The source is IS-Net general use (xuebinqin/DIS, Apache-2.0), in the ONNX form rembg (MIT) publishes. This script:

1. downloads it and checks its SHA-256;
2. keeps only the first output (the mask), so the second, unused one costs no memory;
3. stores every Conv weight as uint8 per output channel beside a DequantizeLinear node. The download is about a quarter
   of the float32 file, and every Conv still runs in float32: activations are never quantized (dynamic quantization
   left blotches on busy backgrounds, measured on the 20 test pictures);
4. writes the whole file as `isnet-general-use-w8-<sha256>.onnx` and prints its size and SHA-256, the entry for
   `media-models.json`. The file goes in the media service's bucket, never in git
   (liveworkspace/docs/specs/006-media/models.md); liveworkspace/apps/media/scripts/upload-models.mjs puts it there.

Run it with Python 3.12 (as the deploy does; the pins have wheels for 3.10 to 3.12) and the `pip` pins in
`packages/workbench/media-models.json`, installed from wheels only:

    pip install --only-binary=:all: onnx==1.19.1 numpy==2.0.2 ml_dtypes==0.7.0 protobuf==7.37.0 typing_extensions==4.16.0


    python3 build_model.py <out-dir>

The same inputs give the same bytes, so the hash checks a rebuild.
"""

import hashlib
import json
import os
import sys
import urllib.request

import numpy as np
import onnx
from onnx import helper, numpy_helper

SOURCE_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx"
SOURCE_SHA256 = "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a"
NAME = "isnet-general-use-w8"


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def fetch(cache: str) -> bytes:
    if not os.path.exists(cache):
        urllib.request.urlretrieve(SOURCE_URL, cache)
    data = open(cache, "rb").read()
    if sha256(data) != SOURCE_SHA256:
        raise SystemExit("source model hash mismatch")
    return data


def keep_mask_output(model: onnx.ModelProto) -> None:
    keep = model.graph.output[0]
    del model.graph.output[:]
    model.graph.output.extend([keep])
    # Drop the nodes only the removed output needed.
    needed = {keep.name}
    kept = []
    for node in reversed(model.graph.node):
        if any(o in needed for o in node.output):
            kept.append(node)
            needed.update(i for i in node.input if i)
    kept.reverse()
    del model.graph.node[:]
    model.graph.node.extend(kept)
    used = {i for n in kept for i in n.input}
    inits = [i for i in model.graph.initializer if i.name in used]
    del model.graph.initializer[:]
    model.graph.initializer.extend(inits)


def quantize_conv_weights(model: onnx.ModelProto) -> int:
    g = model.graph
    inits = {i.name: i for i in g.initializer}
    weights = sorted(
        {(n.input[1], n.op_type) for n in g.node
         if n.op_type in ("Conv", "ConvTranspose") and len(n.input) > 1 and n.input[1] in inits}
    )
    new_inits, new_nodes, renamed = [], [], {}
    for name, op in weights:
        w = numpy_helper.to_array(inits[name]).astype(np.float32)
        axis = 0 if op == "Conv" else 1
        rows = np.moveaxis(w, axis, 0).reshape(w.shape[axis], -1)
        lo = np.minimum(rows.min(1), 0)
        hi = np.maximum(rows.max(1), 0)
        scale = (hi - lo) / 255.0
        scale[scale == 0] = 1e-8
        zero = np.clip(np.round(-lo / scale), 0, 255).astype(np.uint8)
        shape = [1] * w.ndim
        shape[axis] = w.shape[axis]
        q = np.clip(np.round(w / scale.reshape(shape) + zero.reshape(shape)), 0, 255).astype(np.uint8)
        new_inits += [
            numpy_helper.from_array(q, name + "_q"),
            numpy_helper.from_array(scale.astype(np.float32), name + "_scale"),
            numpy_helper.from_array(zero, name + "_zp"),
        ]
        new_nodes.append(helper.make_node(
            "DequantizeLinear", [name + "_q", name + "_scale", name + "_zp"], [name + "_dq"],
            axis=axis, name=name + "_DQ"))
        renamed[name] = name + "_dq"
    kept = [i for i in g.initializer if i.name not in renamed]
    del g.initializer[:]
    g.initializer.extend(kept + new_inits)
    for n in g.node:
        for k, v in enumerate(n.input):
            if v in renamed:
                n.input[k] = renamed[v]
    nodes = new_nodes + list(g.node)
    del g.node[:]
    g.node.extend(nodes)
    for imp in model.opset_import:
        if imp.domain in ("", "ai.onnx") and imp.version < 13:
            imp.version = 13
    return len(renamed)


def main() -> None:
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    model = onnx.load_from_string(fetch(os.path.join(out, "source.onnx")))
    keep_mask_output(model)
    count = quantize_conv_weights(model)
    onnx.checker.check_model(model)
    data = model.SerializeToString()
    digest = sha256(data)
    path = os.path.join(out, f"{NAME}-{digest}.onnx")
    open(path, "wb").write(data)
    print(f"{count} weights")
    print(json.dumps({"file": os.path.basename(path), "bytes": len(data), "sha256": digest}))


if __name__ == "__main__":
    main()
