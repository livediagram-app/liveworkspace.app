'use client';
// The editor's image picker, opened for a favicon or a social picture (docs/specs/040-publishing/publishing.md "Site
// Pictures"): loaded when it is first opened, on the Gallery.
import dynamic from 'next/dynamic';
import type { PickedImage } from '@/lib/upload-image';

const ImagePicker = dynamic(
  () => import('@/components/panels/ImagePicker').then((m) => m.ImagePicker),
  { ssr: false },
);

export function SettingImagePicker({
  ownerId,
  siteId,
  uploadOnly,
  onSelect,
  onClose,
}: {
  ownerId: string;
  siteId: string;
  uploadOnly: boolean;
  onSelect: (image: PickedImage) => void;
  onClose: () => void;
}) {
  return (
    <ImagePicker
      ownerId={ownerId}
      siteId={siteId}
      uploadOnly={uploadOnly}
      forElementId={null}
      initialTab="gallery"
      onSelect={onSelect}
      onClose={onClose}
    />
  );
}
