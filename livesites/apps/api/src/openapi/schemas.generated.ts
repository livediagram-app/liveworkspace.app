// GENERATED FILE: do not edit by hand.
// Produced by scripts/gen-openapi-schemas.mjs from @livesites/api-schema.
// Regenerate with: pnpm --filter @livesites/api gen:openapi
// Served as the `components.schemas` of GET /api/openapi.json (docs/specs/015-api/api-documentation.md).
import type { ComponentSchemas } from '@liveworkspace/api-kit/openapi-types';

export const COMPONENT_SCHEMAS: ComponentSchemas = {
  "AccentEdge": {
    "enum": [
      "left",
      "top",
      "bottom"
    ],
    "type": "string"
  },
  "AccessLevel": {
    "enum": [
      "view",
      "participate",
      "edit"
    ],
    "type": "string"
  },
  "AgentPresenceResult": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "focus": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "status": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "status",
      "focus",
      "expiresAt"
    ],
    "type": "object"
  },
  "Anchor": {
    "enum": [
      "n",
      "nne",
      "ne",
      "ene",
      "e",
      "ese",
      "se",
      "sse",
      "s",
      "ssw",
      "sw",
      "wsw",
      "w",
      "wnw",
      "nw",
      "nnw"
    ],
    "type": "string"
  },
  "AnimEasing": {
    "enum": [
      "smooth",
      "bouncy",
      "snappy",
      "linear"
    ],
    "type": "string"
  },
  "AnimEffect": {
    "enum": [
      "fade",
      "fade-up",
      "fade-down",
      "fade-left",
      "fade-right",
      "zoom-in",
      "zoom-out",
      "blur-in",
      "slide-up",
      "flip",
      "rise"
    ],
    "type": "string"
  },
  "AnimationSpeed": {
    "enum": [
      "slowest",
      "slow",
      "normal",
      "fast"
    ],
    "type": "string"
  },
  "AnnotationElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "annotation",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ArrowElement": {
    "additionalProperties": false,
    "properties": {
      "arrowEnds": {
        "$ref": "#/components/schemas/ArrowEnds"
      },
      "arrowStyle": {
        "$ref": "#/components/schemas/ArrowStyle"
      },
      "arrowheadColor": {
        "type": "string"
      },
      "arrowheadShape": {
        "$ref": "#/components/schemas/ArrowheadShape"
      },
      "arrowheadSize": {
        "$ref": "#/components/schemas/ArrowheadSize"
      },
      "arrowheadStartShape": {
        "$ref": "#/components/schemas/ArrowheadShape"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "curveOffset": {
        "additionalProperties": false,
        "properties": {
          "dx": {
            "type": "number"
          },
          "dy": {
            "type": "number"
          }
        },
        "required": [
          "dx",
          "dy"
        ],
        "type": "object"
      },
      "curvePoints": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "dx": {
              "type": "number"
            },
            "dy": {
              "type": "number"
            }
          },
          "required": [
            "dx",
            "dy"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elbowOffset": {
        "additionalProperties": false,
        "properties": {
          "dx": {
            "type": "number"
          },
          "dy": {
            "type": "number"
          }
        },
        "required": [
          "dx",
          "dy"
        ],
        "type": "object"
      },
      "exactEnd": {
        "type": "boolean"
      },
      "exactStart": {
        "type": "boolean"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "flow": {
        "$ref": "#/components/schemas/ArrowFlow"
      },
      "flowRepeat": {
        "type": "boolean"
      },
      "flowSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "font": {
        "type": "string"
      },
      "from": {
        "$ref": "#/components/schemas/Endpoint"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "labelFill": {
        "type": "string"
      },
      "labelMaxWidth": {
        "type": "number"
      },
      "labelOffset": {
        "additionalProperties": false,
        "properties": {
          "offset": {
            "type": "number"
          },
          "t": {
            "type": "number"
          }
        },
        "required": [
          "t",
          "offset"
        ],
        "type": "object"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "opacity": {
        "type": "number"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "routeBehind": {
        "type": "boolean"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "strokeWidth": {
        "type": "number"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "to": {
        "$ref": "#/components/schemas/Endpoint"
      },
      "type": {
        "const": "arrow",
        "type": "string"
      }
    },
    "required": [
      "id",
      "type",
      "from",
      "to"
    ],
    "type": "object"
  },
  "ArrowEnds": {
    "enum": [
      "from",
      "to",
      "both",
      "none"
    ],
    "type": "string"
  },
  "ArrowFlow": {
    "enum": [
      "dashes",
      "dots",
      "beads",
      "pulse",
      "grow",
      "glow",
      "heartbeat",
      "breathe",
      "shimmer",
      "signal",
      "draw",
      "comet",
      "rainbow",
      "strobe",
      "wind"
    ],
    "type": "string"
  },
  "ArrowStyle": {
    "enum": [
      "straight",
      "curved",
      "angled"
    ],
    "type": "string"
  },
  "ArrowheadShape": {
    "enum": [
      "triangle",
      "triangle-hollow",
      "line",
      "circle",
      "circle-hollow",
      "diamond",
      "diamond-hollow",
      "one",
      "zero-or-one",
      "many",
      "zero-or-many",
      "one-or-many"
    ],
    "type": "string"
  },
  "ArrowheadSize": {
    "enum": [
      "small",
      "medium",
      "large",
      "extra-large"
    ],
    "type": "string"
  },
  "ArtKind": {
    "enum": [
      "arches",
      "sun",
      "waves",
      "grid",
      "blob",
      "stripes",
      "rings",
      "stack",
      "portrait",
      "plate",
      "leaf",
      "peaks"
    ],
    "type": "string"
  },
  "ArticlesShow": {
    "enum": [
      "latest",
      "grid",
      "list",
      "featured",
      "index",
      "carousel",
      "magazine"
    ],
    "type": "string"
  },
  "AttachPoint": {
    "enum": [
      "top-left",
      "top",
      "top-right",
      "right",
      "bottom-right",
      "bottom",
      "bottom-left",
      "left"
    ],
    "type": "string"
  },
  "AutomationDraftPick<ItemPick>": {
    "additionalProperties": false,
    "properties": {
      "path": {
        "type": "string"
      },
      "pick": {
        "$ref": "#/components/schemas/ItemPick"
      }
    },
    "required": [
      "path",
      "pick"
    ],
    "type": "object"
  },
  "AutomationDraftRequest": {
    "additionalProperties": false,
    "properties": {
      "prompt": {
        "type": "string"
      },
      "timeZone": {
        "type": "string"
      }
    },
    "required": [
      "prompt",
      "timeZone"
    ],
    "type": "object"
  },
  "AutomationDraftResponse": {
    "additionalProperties": false,
    "properties": {
      "picks": {
        "items": {
          "$ref": "#/components/schemas/AutomationDraftPick%3CItemPick%3E"
        },
        "type": "array"
      },
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleBody"
      }
    },
    "required": [
      "rule",
      "picks"
    ],
    "type": "object"
  },
  "AutomationGone": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string"
      },
      "more": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "kind",
      "id"
    ],
    "type": "object"
  },
  "AutomationHookAccepted": {
    "additionalProperties": false,
    "properties": {
      "queued": {
        "type": "number"
      }
    },
    "required": [
      "queued"
    ],
    "type": "object"
  },
  "AutomationHookRequest": {
    "additionalProperties": {},
    "properties": {
      "tab": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "AutomationListedRule<AutomationRule,AutomationNeed>": {
    "additionalProperties": false,
    "properties": {
      "attention": {
        "items": {
          "$ref": "#/components/schemas/AutomationNeed"
        },
        "type": "array"
      },
      "chain": {
        "type": "boolean"
      },
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "edited": {
        "$ref": "#/components/schemas/AutomationStamp"
      },
      "enabled": {
        "type": "boolean"
      },
      "hook": {
        "$ref": "#/components/schemas/AutomationWireHook"
      },
      "id": {
        "type": "string"
      },
      "made": {
        "$ref": "#/components/schemas/AutomationStamp"
      },
      "name": {
        "type": "string"
      },
      "needs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "paused": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "reason": {
            "type": "string"
          },
          "webhook": {
            "type": "string"
          }
        },
        "required": [
          "reason",
          "at"
        ],
        "type": "object"
      },
      "replaced": {
        "$ref": "#/components/schemas/AutomationStamp"
      },
      "stats": {
        "$ref": "#/components/schemas/AutomationWireStats"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/ItemPart"
      }
    },
    "required": [
      "attention",
      "chain",
      "conditions",
      "edited",
      "enabled",
      "id",
      "made",
      "name",
      "needs",
      "stats",
      "steps",
      "timeZone",
      "trigger"
    ],
    "type": "object"
  },
  "AutomationNeed": {
    "$ref": "#/components/schemas/ItemRef"
  },
  "AutomationOrderRequest": {
    "additionalProperties": false,
    "properties": {
      "ids": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "ids"
    ],
    "type": "object"
  },
  "AutomationPerson": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "AutomationResult": {
    "enum": [
      "done",
      "no_match",
      "skipped",
      "failed",
      "waiting"
    ],
    "type": "string"
  },
  "AutomationRuleBody": {
    "$ref": "#/components/schemas/ItemRuleBody"
  },
  "AutomationRuleResponse": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationListedRule%3CAutomationRule%2CAutomationNeed%3E"
      }
    },
    "required": [
      "rule"
    ],
    "type": "object"
  },
  "AutomationRuleSummary": {
    "additionalProperties": false,
    "properties": {
      "conditions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "made": {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "by": {
            "type": "string"
          }
        },
        "required": [
          "by",
          "at"
        ],
        "type": "object"
      },
      "name": {
        "type": "string"
      },
      "on": {
        "type": "boolean"
      },
      "paused": {
        "type": "boolean"
      },
      "picks": {
        "type": "boolean"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryStep"
        },
        "type": "array"
      },
      "trigger": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "on",
      "paused",
      "trigger",
      "picks",
      "conditions",
      "steps",
      "made"
    ],
    "type": "object"
  },
  "AutomationRun": {
    "additionalProperties": false,
    "properties": {
      "afterWait": {
        "type": "number"
      },
      "at": {
        "type": "number"
      },
      "gone": {
        "$ref": "#/components/schemas/AutomationGone"
      },
      "id": {
        "type": "string"
      },
      "reason": {
        "type": "string"
      },
      "result": {
        "$ref": "#/components/schemas/AutomationResult"
      },
      "ruleId": {
        "type": "string"
      },
      "ruleName": {
        "type": "string"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/AutomationStepLine"
        },
        "type": "array"
      },
      "subject": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/AutomationSubject"
          },
          {
            "type": "null"
          }
        ]
      },
      "tookMs": {
        "type": "number"
      },
      "waitsUntil": {
        "type": "number"
      }
    },
    "required": [
      "at",
      "id",
      "result",
      "ruleId",
      "ruleName",
      "steps",
      "subject",
      "tookMs"
    ],
    "type": "object"
  },
  "AutomationRunNowRequest": {
    "additionalProperties": false,
    "properties": {
      "tab": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "AutomationRunResponse": {
    "additionalProperties": false,
    "properties": {
      "run": {
        "$ref": "#/components/schemas/AutomationRun"
      }
    },
    "required": [
      "run"
    ],
    "type": "object"
  },
  "AutomationRunsResponse": {
    "additionalProperties": false,
    "properties": {
      "runs": {
        "items": {
          "$ref": "#/components/schemas/AutomationRun"
        },
        "type": "array"
      }
    },
    "required": [
      "runs"
    ],
    "type": "object"
  },
  "AutomationSecretResponse": {
    "additionalProperties": false,
    "properties": {
      "hook": {
        "$ref": "#/components/schemas/AutomationWireHook"
      },
      "secret": {
        "type": "string"
      }
    },
    "required": [
      "secret",
      "hook"
    ],
    "type": "object"
  },
  "AutomationStamp": {
    "additionalProperties": false,
    "properties": {
      "account": {
        "type": "string"
      },
      "ai": {
        "const": true,
        "type": "boolean"
      },
      "at": {
        "type": "number"
      },
      "by": {
        "$ref": "#/components/schemas/AutomationPerson"
      }
    },
    "required": [
      "by",
      "at"
    ],
    "type": "object"
  },
  "AutomationStepLine": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "by": {
            "$ref": "#/components/schemas/AutomationPerson"
          },
          "kind": {
            "const": "trigger",
            "type": "string"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "kind": {
            "const": "condition",
            "type": "string"
          },
          "ok": {
            "type": "boolean"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "ok",
          "text"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ai": {
            "const": true,
            "type": "boolean"
          },
          "already": {
            "const": true,
            "type": "boolean"
          },
          "gone": {
            "$ref": "#/components/schemas/AutomationGone"
          },
          "kind": {
            "const": "action",
            "type": "string"
          },
          "ok": {
            "type": "boolean"
          },
          "text": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "ok",
          "text"
        ],
        "type": "object"
      }
    ]
  },
  "AutomationSubject": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "title"
    ],
    "type": "object"
  },
  "AutomationSummaryLine": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "type": "string"
      },
      "via": {
        "$ref": "#/components/schemas/AutomationVia"
      },
      "words": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "words"
    ],
    "type": "object"
  },
  "AutomationSummaryResponse": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleSummary"
      }
    },
    "required": [
      "rule"
    ],
    "type": "object"
  },
  "AutomationSummaryStep": {
    "additionalProperties": false,
    "properties": {
      "conditions": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "else": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryLine"
        },
        "type": "array"
      },
      "kind": {
        "type": "string"
      },
      "then": {
        "items": {
          "$ref": "#/components/schemas/AutomationSummaryLine"
        },
        "type": "array"
      },
      "via": {
        "$ref": "#/components/schemas/AutomationVia"
      },
      "words": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "words"
    ],
    "type": "object"
  },
  "AutomationTestRequest": {
    "additionalProperties": false,
    "properties": {
      "rule": {
        "$ref": "#/components/schemas/AutomationRuleBody"
      },
      "tab": {
        "type": "string"
      }
    },
    "required": [
      "rule"
    ],
    "type": "object"
  },
  "AutomationToggleRequest": {
    "additionalProperties": false,
    "properties": {
      "enabled": {
        "type": "boolean"
      }
    },
    "required": [
      "enabled"
    ],
    "type": "object"
  },
  "AutomationVia": {
    "enum": [
      "webhook",
      "slack",
      "teams"
    ],
    "type": "string"
  },
  "AutomationWireHook": {
    "additionalProperties": false,
    "properties": {
      "secret": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "last4": {
                "type": "string"
              },
              "madeAt": {
                "type": "number"
              },
              "usedAt": {
                "type": [
                  "number",
                  "null"
                ]
              }
            },
            "required": [
              "last4",
              "madeAt",
              "usedAt"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "secret"
    ],
    "type": "object"
  },
  "AutomationWireStats": {
    "additionalProperties": false,
    "properties": {
      "failuresInARow": {
        "type": "number"
      },
      "lastRunAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "nextAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "runsThisWeek": {
        "type": "number"
      }
    },
    "required": [
      "lastRunAt",
      "runsThisWeek",
      "failuresInARow"
    ],
    "type": "object"
  },
  "AutomationsListResponse": {
    "additionalProperties": false,
    "properties": {
      "guest": {
        "const": true,
        "type": "boolean"
      },
      "owner": {
        "type": "string"
      },
      "people": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "rules": {
        "items": {
          "$ref": "#/components/schemas/AutomationListedRule%3CAutomationRule%2CAutomationNeed%3E"
        },
        "type": "array"
      },
      "rulesMax": {
        "type": "number"
      },
      "runsPerDay": {
        "type": "number"
      },
      "runsToday": {
        "type": "number"
      },
      "tabs": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "name": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "name"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "rules",
      "runsToday",
      "runsPerDay"
    ],
    "type": "object"
  },
  "BackLink": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "back",
        "type": "string"
      },
      "transition": {
        "$ref": "#/components/schemas/PageLinkTransition"
      }
    },
    "required": [
      "kind"
    ],
    "type": "object"
  },
  "BackgroundPattern": {
    "enum": [
      "grid",
      "blank",
      "lines",
      "crosshatch",
      "graph",
      "confetti",
      "stripes",
      "diagonal",
      "waves",
      "bricks",
      "hexagonal",
      "engineering",
      "checkerboard",
      "sparkles",
      "eggs",
      "cobwebs",
      "snowflakes",
      "candy-stripes",
      "flow",
      "drift",
      "aurora",
      "ripple",
      "ribbons"
    ],
    "type": "string"
  },
  "BgFocus": {
    "enum": [
      "top-left",
      "top",
      "top-right",
      "left",
      "center",
      "right",
      "bottom-left",
      "bottom",
      "bottom-right"
    ],
    "type": "string"
  },
  "BgMedia": {
    "enum": [
      "picture",
      "video"
    ],
    "type": "string"
  },
  "BorderRadius": {
    "enum": [
      "none",
      "sm",
      "md",
      "lg",
      "full"
    ],
    "type": "string"
  },
  "BorderStroke": {
    "enum": [
      "none",
      "thin",
      "medium",
      "thick",
      "extra-thick"
    ],
    "type": "string"
  },
  "BorderStyle": {
    "enum": [
      "solid",
      "dashed",
      "dotted",
      "dash-dot",
      "long-dash",
      "dash-dot-dot"
    ],
    "type": "string"
  },
  "BoxedElement": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ShapeElement"
      },
      {
        "$ref": "#/components/schemas/TextElement"
      },
      {
        "$ref": "#/components/schemas/StickyElement"
      },
      {
        "$ref": "#/components/schemas/ImageElement"
      },
      {
        "$ref": "#/components/schemas/FreehandElement"
      },
      {
        "$ref": "#/components/schemas/PathElement"
      },
      {
        "$ref": "#/components/schemas/TableElement"
      },
      {
        "$ref": "#/components/schemas/AnnotationElement"
      },
      {
        "$ref": "#/components/schemas/LinkCardElement"
      },
      {
        "$ref": "#/components/schemas/VideoElement"
      }
    ]
  },
  "BulkFields": {
    "additionalProperties": {
      "type": "string"
    },
    "description": "Element id to column name.",
    "type": "object"
  },
  "CanvasComponent": {
    "additionalProperties": false,
    "description": "A main: a name, a frame (its own box, top-left at 0, 0) and the elements it is made of, in the frame's space.",
    "properties": {
      "archived": {
        "type": "boolean"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "width": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "width",
      "height",
      "elements",
      "updatedAt"
    ],
    "type": "object"
  },
  "CapabilitiesResponse": {
    "additionalProperties": false,
    "properties": {
      "apiBase": {
        "type": "string"
      },
      "authEnabled": {
        "type": "boolean"
      },
      "cli": {
        "additionalProperties": false,
        "properties": {
          "minVersion": {
            "type": "string"
          }
        },
        "required": [
          "minVersion"
        ],
        "type": "object"
      },
      "communityEnabled": {
        "type": "boolean"
      },
      "emailEnabled": {
        "type": "boolean"
      },
      "oauthIssuer": {
        "type": "string"
      },
      "siteFormat": {
        "type": "number"
      }
    },
    "type": "object"
  },
  "CardMedia": {
    "enum": [
      "badge",
      "tile",
      "initial"
    ],
    "type": "string"
  },
  "CardsShow": {
    "enum": [
      "grid",
      "list",
      "menu",
      "table",
      "board",
      "checklist",
      "agenda"
    ],
    "type": "string"
  },
  "CardsSort": {
    "enum": [
      "board",
      "title",
      "date",
      "newest",
      "changed"
    ],
    "type": "string"
  },
  "ChangesetAuthor": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name",
      "color"
    ],
    "type": "object"
  },
  "ChangesetBase": {
    "additionalProperties": false,
    "properties": {
      "elements": {
        "additionalProperties": {
          "type": "string"
        },
        "type": "object"
      },
      "rev": {
        "type": "number"
      }
    },
    "required": [
      "rev"
    ],
    "type": "object"
  },
  "ChangesetCounts": {
    "additionalProperties": false,
    "properties": {
      "added": {
        "type": "number"
      },
      "changed": {
        "type": "number"
      },
      "removed": {
        "type": "number"
      }
    },
    "required": [
      "added",
      "changed",
      "removed"
    ],
    "type": "object"
  },
  "ChangesetDetail": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "$ref": "#/components/schemas/ChangesetSummary"
      },
      "results": {
        "items": {
          "$ref": "#/components/schemas/ResultLine"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "changeset",
      "results",
      "text"
    ],
    "type": "object"
  },
  "ChangesetReplaceBody": {
    "additionalProperties": false,
    "properties": {
      "elements": {
        "items": {},
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "layout": {
        "enum": [
          "auto",
          "preserve"
        ],
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "template": {
        "type": "string"
      },
      "theme": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ChangesetRequest": {
    "additionalProperties": false,
    "properties": {
      "base": {
        "$ref": "#/components/schemas/ChangesetBase"
      },
      "operations": {
        "anyOf": [
          {
            "items": {},
            "type": "array"
          },
          {
            "type": "string"
          }
        ]
      },
      "replace": {
        "$ref": "#/components/schemas/ChangesetReplaceBody"
      },
      "strict": {
        "type": "boolean"
      },
      "summary": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ChangesetResponse": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ChangesetWritten"
          },
          {
            "type": "null"
          }
        ]
      },
      "dryRun": {
        "type": "boolean"
      },
      "lint": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/LintReport"
          },
          {
            "type": "null"
          }
        ]
      },
      "results": {
        "items": {
          "$ref": "#/components/schemas/ResultLine"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      },
      "warnings": {
        "items": {
          "type": "string"
        },
        "type": "array"
      }
    },
    "required": [
      "dryRun",
      "changeset",
      "results",
      "text",
      "warnings",
      "lint"
    ],
    "type": "object"
  },
  "ChangesetSummary": {
    "additionalProperties": false,
    "properties": {
      "agent": {
        "type": "boolean"
      },
      "author": {
        "$ref": "#/components/schemas/ChangesetAuthor"
      },
      "counts": {
        "$ref": "#/components/schemas/ChangesetCounts"
      },
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "revertOf": {
        "type": [
          "string",
          "null"
        ]
      },
      "summary": {
        "type": [
          "string",
          "null"
        ]
      },
      "tabId": {
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tabId",
      "rev",
      "author",
      "agent",
      "summary",
      "counts",
      "revertOf",
      "createdAt"
    ],
    "type": "object"
  },
  "ChangesetWritten": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "previousRev": {
        "type": "number"
      },
      "rebasedOver": {
        "type": "number"
      },
      "rev": {
        "type": "number"
      },
      "tabId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tabId",
      "rev",
      "previousRev",
      "rebasedOver"
    ],
    "type": "object"
  },
  "ChartBoardSource": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "boardId": {
        "type": "string"
      },
      "by": {
        "$ref": "#/components/schemas/LinkBoardCountBy"
      },
      "filter": {
        "additionalProperties": false,
        "properties": {
          "label": {
            "type": "string"
          },
          "person": {
            "type": "string"
          },
          "priority": {
            "type": "string"
          },
          "type": {
            "type": "string"
          }
        },
        "type": "object"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "board",
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sourceName": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "boardId",
      "by",
      "itemId",
      "itemName",
      "kind",
      "label",
      "readAt",
      "sourceName"
    ],
    "type": "object"
  },
  "ChartLegendPosition": {
    "enum": [
      "top",
      "right",
      "bottom",
      "left"
    ],
    "type": "string"
  },
  "ChartMetricSource": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "metric",
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "metric": {
        "type": "string"
      },
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sourceName": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "itemId",
      "itemName",
      "kind",
      "label",
      "metric",
      "readAt",
      "sourceName"
    ],
    "type": "object"
  },
  "ChartPaletteId": {
    "enum": [
      "vivid",
      "ocean",
      "forest",
      "sunset",
      "berry",
      "earth",
      "grey",
      "contrast"
    ],
    "type": "string"
  },
  "ChartRangeSource": {
    "additionalProperties": false,
    "properties": {
      "a1": {
        "type": "string"
      },
      "app": {
        "const": "liveplanner",
        "type": "string"
      },
      "cols": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "frozen": {
        "const": true,
        "type": "boolean"
      },
      "itemId": {
        "type": "string"
      },
      "itemName": {
        "type": "string"
      },
      "kind": {
        "const": "sheet",
        "type": "string"
      },
      "range": {
        "additionalProperties": false,
        "properties": {
          "c1": {
            "type": "string"
          },
          "c2": {
            "type": "string"
          },
          "r1": {
            "type": "string"
          },
          "r2": {
            "type": "string"
          }
        },
        "required": [
          "r1",
          "c1",
          "r2",
          "c2"
        ],
        "type": "object"
      },
      "readAt": {
        "type": "number"
      },
      "series": {
        "items": {
          "type": "number"
        },
        "type": "array"
      },
      "sheetId": {
        "type": "string"
      },
      "sheetName": {
        "type": "string"
      }
    },
    "required": [
      "a1",
      "app",
      "itemId",
      "itemName",
      "range",
      "readAt",
      "sheetId",
      "sheetName"
    ],
    "type": "object"
  },
  "ChartSheetSource": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ChartRangeSource"
      },
      {
        "$ref": "#/components/schemas/ChartBoardSource"
      },
      {
        "$ref": "#/components/schemas/ChartMetricSource"
      }
    ]
  },
  "ChartVariant": {
    "enum": [
      "horizontal",
      "area",
      "scatter",
      "doughnut"
    ],
    "type": "string"
  },
  "ChecklistItem": {
    "additionalProperties": false,
    "properties": {
      "done": {
        "type": "boolean"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "text",
      "done"
    ],
    "type": "object"
  },
  "ChipLook": {
    "enum": [
      "solid",
      "ink",
      "outline",
      "tinted",
      "quiet"
    ],
    "type": "string"
  },
  "CodeLanguage": {
    "enum": [
      "plain",
      "ts",
      "js",
      "python",
      "json",
      "bash",
      "sql",
      "html",
      "css",
      "yaml"
    ],
    "type": "string"
  },
  "CodeThemeId": {
    "enum": [
      "midnight",
      "graphite",
      "ocean",
      "forest",
      "plum",
      "contrast",
      "paper",
      "parchment"
    ],
    "type": "string"
  },
  "ColourRef": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "token": {
            "$ref": "#/components/schemas/PaletteRole"
          }
        },
        "required": [
          "token"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "hex": {
            "type": "string"
          }
        },
        "required": [
          "hex"
        ],
        "type": "object"
      }
    ],
    "description": "A colour: a palette role (preferred; follows the theme) or a raw `#rrggbb` (kept when the theme changes)."
  },
  "Comment": {
    "additionalProperties": false,
    "properties": {
      "agent": {
        "type": "string"
      },
      "ai": {
        "const": true,
        "type": "boolean"
      },
      "authorColor": {
        "type": "string"
      },
      "authorId": {
        "type": "string"
      },
      "authorName": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "editedAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "mentions": {
        "items": {
          "$ref": "#/components/schemas/CommentMention"
        },
        "type": "array"
      },
      "needsResponse": {
        "const": true,
        "type": "boolean"
      },
      "reactions": {
        "items": {
          "$ref": "#/components/schemas/CommentReaction"
        },
        "type": "array"
      },
      "roomCredited": {
        "const": true,
        "type": "boolean"
      },
      "text": {
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "text",
      "createdAt",
      "authorName",
      "authorColor"
    ],
    "type": "object"
  },
  "CommentMention": {
    "additionalProperties": false,
    "properties": {
      "handle": {
        "type": "string"
      },
      "memberId": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "userId",
      "name",
      "handle"
    ],
    "type": "object"
  },
  "CommentReaction": {
    "additionalProperties": false,
    "properties": {
      "by": {
        "type": "string"
      },
      "emoji": {
        "$ref": "#/components/schemas/CommentReactionId"
      },
      "name": {
        "type": "string"
      },
      "person": {
        "type": "string"
      }
    },
    "required": [
      "emoji",
      "by",
      "name"
    ],
    "type": "object"
  },
  "CommentReactionId": {
    "enum": [
      "thumbs-up",
      "thumbs-down",
      "laugh",
      "hooray",
      "heart",
      "eyes"
    ],
    "type": "string"
  },
  "CommentThread": {
    "additionalProperties": false,
    "properties": {
      "comments": {
        "items": {
          "$ref": "#/components/schemas/Comment"
        },
        "type": "array"
      },
      "resolved": {
        "type": "boolean"
      }
    },
    "required": [
      "comments",
      "resolved"
    ],
    "type": "object"
  },
  "CommentsView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "threads": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "comments": {
              "items": {
                "additionalProperties": false,
                "properties": {
                  "authorName": {
                    "type": "string"
                  },
                  "createdAt": {
                    "type": "number"
                  },
                  "text": {
                    "type": "string"
                  }
                },
                "required": [
                  "authorName",
                  "createdAt",
                  "text"
                ],
                "type": "object"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "ref": {
              "type": "string"
            },
            "resolved": {
              "type": "boolean"
            }
          },
          "required": [
            "ref",
            "kind",
            "label",
            "resolved",
            "comments"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "threads",
      "elision"
    ],
    "type": "object"
  },
  "CommunityApp": {
    "enum": [
      "livediagram.app",
      "liveplanner.app",
      "livedocuments.app",
      "livedesign.app",
      "livehuddle.app",
      "liveknowledge.app",
      "livesites.app"
    ],
    "type": "string"
  },
  "CommunityAuthor": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "picture": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "name",
      "color",
      "picture"
    ],
    "type": "object"
  },
  "CommunityCategory": {
    "enum": [
      "blog",
      "branding",
      "business",
      "campus",
      "careers",
      "decisions",
      "education",
      "engineering",
      "events",
      "finance",
      "games",
      "goals",
      "handbooks",
      "health",
      "hiring",
      "home",
      "homes",
      "ideas",
      "landing",
      "learning",
      "marketing",
      "media",
      "meetings",
      "office",
      "onboarding",
      "other",
      "outdoor",
      "people",
      "personal",
      "photos",
      "pitches",
      "planning",
      "plans",
      "portfolio",
      "printing",
      "processes",
      "product",
      "recreation",
      "reports",
      "retros",
      "sales",
      "shopping",
      "social",
      "software",
      "speeches",
      "strategy",
      "support",
      "team",
      "travel",
      "venues",
      "websites",
      "work"
    ],
    "type": "string"
  },
  "CommunityMinePost": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "app": {
        "$ref": "#/components/schemas/CommunityApp"
      },
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "copyCount": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "documentId": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "likeCount": {
        "type": "number"
      },
      "liked": {
        "type": "boolean"
      },
      "publishedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/CommunityPostState"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "anonymous",
      "app",
      "author",
      "category",
      "copyCount",
      "description",
      "documentId",
      "id",
      "likeCount",
      "liked",
      "publishedAt",
      "shareCode",
      "state",
      "tags",
      "title",
      "updatedAt"
    ],
    "type": "object"
  },
  "CommunityMineResponse": {
    "additionalProperties": false,
    "properties": {
      "nextOffset": {
        "type": [
          "number",
          "null"
        ]
      },
      "posts": {
        "items": {
          "$ref": "#/components/schemas/CommunityMinePost"
        },
        "type": "array"
      },
      "totals": {
        "$ref": "#/components/schemas/CommunityMineTotals"
      }
    },
    "required": [
      "posts",
      "nextOffset",
      "totals"
    ],
    "type": "object"
  },
  "CommunityMineTotals": {
    "additionalProperties": false,
    "properties": {
      "copies": {
        "type": "number"
      },
      "likes": {
        "type": "number"
      },
      "posts": {
        "type": "number"
      }
    },
    "required": [
      "posts",
      "likes",
      "copies"
    ],
    "type": "object"
  },
  "CommunityOwnPost": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "app": {
        "$ref": "#/components/schemas/CommunityApp"
      },
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "copyCount": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "likeCount": {
        "type": "number"
      },
      "liked": {
        "type": "boolean"
      },
      "publishedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": "string"
      },
      "state": {
        "$ref": "#/components/schemas/CommunityPostState"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "anonymous",
      "app",
      "author",
      "category",
      "copyCount",
      "description",
      "id",
      "likeCount",
      "liked",
      "publishedAt",
      "shareCode",
      "state",
      "tags",
      "title",
      "updatedAt"
    ],
    "type": "object"
  },
  "CommunityPostInput": {
    "additionalProperties": false,
    "properties": {
      "anonymous": {
        "type": "boolean"
      },
      "category": {
        "$ref": "#/components/schemas/CommunityCategory"
      },
      "description": {
        "type": "string"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "description",
      "category",
      "tags",
      "anonymous"
    ],
    "type": "object"
  },
  "CommunityPostState": {
    "enum": [
      "listed",
      "hidden"
    ],
    "type": "string"
  },
  "CommunityShareInfo": {
    "additionalProperties": false,
    "properties": {
      "author": {
        "$ref": "#/components/schemas/CommunityAuthor"
      },
      "postId": {
        "type": "string"
      }
    },
    "required": [
      "postId",
      "author"
    ],
    "type": "object"
  },
  "ComponentMember": {
    "additionalProperties": false,
    "description": "An element of an open edit session: the instance it is editing and the main element it stands for.",
    "properties": {
      "elementId": {
        "type": "string"
      },
      "instanceId": {
        "type": "string"
      }
    },
    "required": [
      "instanceId",
      "elementId"
    ],
    "type": "object"
  },
  "ComponentOverride": {
    "additionalProperties": false,
    "description": "What an instance changes about one element of its main, without detaching.",
    "properties": {
      "fillColor": {
        "type": "string"
      },
      "iconId": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "strokeColor": {
        "type": "string"
      },
      "textColor": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "ComponentResponse": {
    "additionalProperties": false,
    "properties": {
      "component": {
        "$ref": "#/components/schemas/CanvasComponent"
      }
    },
    "required": [
      "component"
    ],
    "type": "object"
  },
  "ComponentsResponse": {
    "additionalProperties": false,
    "properties": {
      "components": {
        "items": {
          "$ref": "#/components/schemas/CanvasComponent"
        },
        "type": "array"
      }
    },
    "required": [
      "components"
    ],
    "type": "object"
  },
  "ConceptAnim": {
    "enum": [
      "build",
      "pulse",
      "flow"
    ],
    "type": "string"
  },
  "ConceptRow": {
    "additionalProperties": false,
    "properties": {
      "label": {
        "type": "string"
      },
      "note": {
        "type": "string"
      }
    },
    "required": [
      "label"
    ],
    "type": "object"
  },
  "ContactSendTo": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "email",
            "type": "string"
          }
        },
        "required": [
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "cardTypeId": {
            "type": "string"
          },
          "chosenBy": {
            "description": "Who chose the plan (their account id): stamped by the api on every save, never read from a client (section-library.md \"Who chose the plan\"). Absent on a form saved before it, or on a copy: its owner.",
            "type": "string"
          },
          "kind": {
            "const": "plan",
            "type": "string"
          },
          "planId": {
            "type": "string"
          },
          "planName": {
            "type": "string"
          },
          "status": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "planId",
          "cardTypeId",
          "status"
        ],
        "type": "object"
      }
    ],
    "description": "A Contact form's destination: the owner's verified account email, or one card in a liveplanner plan."
  },
  "ContentWidth": {
    "enum": [
      "narrow",
      "normal",
      "wide",
      "wider",
      "full"
    ],
    "type": "string"
  },
  "CreationTabKind": {
    "const": "diagram",
    "type": "string"
  },
  "CurrentTokenResponse": {
    "additionalProperties": false,
    "properties": {
      "accountId": {
        "type": "string"
      },
      "accountName": {
        "type": [
          "string",
          "null"
        ]
      },
      "expiresAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "role": {
        "enum": [
          "full",
          "read-only"
        ],
        "type": "string"
      },
      "tokenId": {
        "type": "string"
      },
      "tokenName": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "accountId",
      "accountName",
      "tokenId",
      "tokenName",
      "role",
      "expiresAt"
    ],
    "type": "object"
  },
  "DarkMode": {
    "enum": [
      "off",
      "system",
      "always"
    ],
    "type": "string"
  },
  "DeckShow": {
    "enum": [
      "slideshow",
      "filmstrip",
      "grid",
      "featured",
      "stack",
      "split"
    ],
    "type": "string"
  },
  "DesignShow": {
    "enum": [
      "gallery",
      "showcase",
      "filmstrip",
      "browser",
      "stack",
      "mosaic"
    ],
    "type": "string"
  },
  "DiagramShow": {
    "enum": [
      "full",
      "framed",
      "split",
      "gallery",
      "zoom",
      "tabs"
    ],
    "type": "string"
  },
  "DiffView": {
    "additionalProperties": false,
    "properties": {
      "changes": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "changes": {
              "items": {
                "additionalProperties": false,
                "properties": {
                  "after": {},
                  "before": {},
                  "field": {
                    "type": "string"
                  }
                },
                "required": [
                  "field",
                  "before",
                  "after"
                ],
                "type": "object"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "op": {
              "enum": [
                "+",
                "-",
                "~"
              ],
              "type": "string"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "op",
            "ref",
            "kind",
            "label",
            "changes"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "since": {
        "type": "number"
      }
    },
    "required": [
      "header",
      "since",
      "changes",
      "elision"
    ],
    "type": "object"
  },
  "DocsShow": {
    "enum": [
      "sidebar",
      "rail",
      "focus",
      "cards",
      "help",
      "contents"
    ],
    "type": "string"
  },
  "DrawingAnimation": {
    "enum": [
      "draw",
      "trace",
      "dash",
      "boil",
      "ink",
      "glow",
      "shimmer"
    ],
    "type": "string"
  },
  "EditWarning": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "$ref": "#/components/schemas/EditWarningCode"
      },
      "message": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "code",
      "message"
    ],
    "type": "object"
  },
  "EditWarningCode": {
    "enum": [
      "no_base",
      "shape_coerced",
      "value_coerced",
      "label_capped",
      "colour_overrides_theme",
      "arrows_freed"
    ],
    "type": "string"
  },
  "EditorMode": {
    "const": "pages",
    "type": "string"
  },
  "Element": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/BoxedElement"
      },
      {
        "$ref": "#/components/schemas/ArrowElement"
      }
    ]
  },
  "ElementAction": {
    "additionalProperties": false,
    "properties": {
      "assignee": {
        "$ref": "#/components/schemas/ElementActionAssignee"
      },
      "assignerId": {
        "type": "string"
      },
      "assignerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "description": {
        "type": "string"
      },
      "due": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "status": {
        "$ref": "#/components/schemas/ElementActionStatus"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "description",
      "assignee",
      "teamId",
      "assignerId",
      "assignerName",
      "status",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "ElementActionAssignee": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "memberId": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "userId",
      "name"
    ],
    "type": "object"
  },
  "ElementActionStatus": {
    "enum": [
      "open",
      "done",
      "wont-do"
    ],
    "type": "string"
  },
  "ElementAnimation": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ShapeAnimation"
      },
      {
        "$ref": "#/components/schemas/StickyAnimation"
      },
      {
        "$ref": "#/components/schemas/DrawingAnimation"
      },
      {
        "$ref": "#/components/schemas/MediaAnimation"
      },
      {
        "$ref": "#/components/schemas/TableAnimation"
      }
    ]
  },
  "ElementId": {
    "type": "string"
  },
  "ElementLink": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "tab",
            "type": "string"
          },
          "tabId": {
            "$ref": "#/components/schemas/TabId"
          }
        },
        "required": [
          "kind",
          "tabId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "elementId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "kind": {
            "const": "element",
            "type": "string"
          },
          "tabId": {
            "$ref": "#/components/schemas/TabId"
          }
        },
        "required": [
          "kind",
          "tabId",
          "elementId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "site",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "siteId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "siteId",
          "name"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "url",
            "type": "string"
          },
          "url": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "url"
        ],
        "type": "object"
      },
      {
        "$ref": "#/components/schemas/ScreenLink"
      }
    ]
  },
  "ElementShadow": {
    "additionalProperties": false,
    "properties": {
      "blur": {
        "type": "number"
      },
      "offsetX": {
        "type": "number"
      },
      "offsetY": {
        "type": "number"
      },
      "opacity": {
        "type": "number"
      }
    },
    "required": [
      "offsetX",
      "offsetY",
      "blur",
      "opacity"
    ],
    "type": "object"
  },
  "Elision": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "arguments": {
            "additionalProperties": {
              "type": [
                "string",
                "number",
                "boolean"
              ]
            },
            "type": "object"
          },
          "collapsed": {
            "items": {
              "additionalProperties": false,
              "properties": {
                "elements": {
                  "type": "number"
                },
                "kind": {
                  "type": "string"
                },
                "ref": {
                  "type": "string"
                }
              },
              "required": [
                "ref",
                "kind",
                "elements"
              ],
              "type": "object"
            },
            "type": "array"
          },
          "command": {
            "type": "string"
          },
          "dropped": {
            "items": {
              "enum": [
                "notes",
                "attributes"
              ],
              "type": "string"
            },
            "type": "array"
          },
          "omitted": {
            "items": {
              "additionalProperties": false,
              "properties": {
                "count": {
                  "type": "number"
                },
                "noun": {
                  "type": "string"
                }
              },
              "required": [
                "noun",
                "count"
              ],
              "type": "object"
            },
            "type": "array"
          }
        },
        "required": [
          "dropped",
          "collapsed",
          "omitted",
          "arguments",
          "command"
        ],
        "type": "object"
      },
      {
        "type": "null"
      }
    ]
  },
  "EmbedProvider": {
    "enum": [
      "youtube",
      "vimeo",
      "loom",
      "figma",
      "gdocs",
      "website",
      "live"
    ],
    "type": "string"
  },
  "Endpoint": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "free",
            "type": "string"
          },
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "x",
          "y"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "anchor": {
            "$ref": "#/components/schemas/Anchor"
          },
          "elementId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "kind": {
            "const": "pinned",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "elementId",
          "anchor"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "arrowId": {
            "$ref": "#/components/schemas/ElementId"
          },
          "kind": {
            "const": "on-arrow",
            "type": "string"
          },
          "t": {
            "type": "number"
          }
        },
        "required": [
          "kind",
          "arrowId",
          "t"
        ],
        "type": "object"
      }
    ]
  },
  "FieldChange": {
    "additionalProperties": false,
    "properties": {
      "from": {
        "$ref": "#/components/schemas/JsonValue"
      },
      "key": {
        "type": "string"
      },
      "to": {
        "$ref": "#/components/schemas/JsonValue"
      }
    },
    "required": [
      "key"
    ],
    "type": "object"
  },
  "FindField": {
    "enum": [
      "label",
      "note",
      "edge",
      "cell",
      "item",
      "node",
      "code",
      "comment"
    ],
    "type": "string"
  },
  "FindView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "matches": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "field": {
              "$ref": "#/components/schemas/FindField"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "path": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "kind",
            "label",
            "field",
            "path"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "q": {
        "type": "string"
      }
    },
    "required": [
      "header",
      "q",
      "matches",
      "elision"
    ],
    "type": "object"
  },
  "Finish": {
    "enum": [
      "flexible",
      "professional",
      "sketch",
      "marker"
    ],
    "type": "string"
  },
  "Folder": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "ownerId": {
        "type": "string"
      },
      "parentId": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "ownerId",
      "parentId",
      "teamId",
      "name",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "FormShow": {
    "enum": [
      "stacked",
      "columns",
      "card",
      "split",
      "inline",
      "underlined"
    ],
    "type": "string"
  },
  "FreehandElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "closed": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "packedPoints": {
        "description": "The stroke's points, normalised into its box, and a pen's pressure at each when it reported one, packed into one block: base64 of a version byte, a flags byte and a little-endian record per point (x u16, y u16, optional pressure u8). See docs/specs/006-site/stroke-points.md.",
        "format": "byte",
        "type": "string"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "pen": {
        "const": "highlighter",
        "type": "string"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penWidth": {
        "type": "number"
      },
      "rotation": {
        "type": "number"
      },
      "straightEdges": {
        "type": "boolean"
      },
      "streamline": {
        "type": "number"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "themeLockFill": {
        "type": "boolean"
      },
      "type": {
        "const": "freehand",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "packedPoints",
      "closed"
    ],
    "type": "object"
  },
  "FreehandRunJson": {
    "additionalProperties": false,
    "properties": {
      "closed": {
        "type": "number"
      },
      "refs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "run": {
        "const": "freehand",
        "type": "string"
      }
    },
    "required": [
      "run",
      "refs",
      "closed"
    ],
    "type": "object"
  },
  "GraphView": {
    "additionalProperties": false,
    "properties": {
      "arrows": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "nodes": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "kind": {
              "type": "string"
            },
            "label": {
              "type": [
                "string",
                "null"
              ]
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "id",
            "kind",
            "label"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "nodes",
      "arrows",
      "elision"
    ],
    "type": "object"
  },
  "HeroCaption": {
    "additionalProperties": false,
    "properties": {
      "subtitle": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "title",
      "subtitle"
    ],
    "type": "object"
  },
  "HoverEffect": {
    "enum": [
      "lift",
      "grow",
      "glow",
      "tilt"
    ],
    "type": "string"
  },
  "HuedPenColourName": {
    "description": "The eight hued stock colours, each tuned per board.",
    "enum": [
      "blue",
      "red",
      "orange",
      "yellow",
      "green",
      "teal",
      "violet",
      "pink"
    ],
    "type": "string"
  },
  "IconAnimation": {
    "enum": [
      "spin",
      "beat",
      "pulse",
      "glow",
      "ping",
      "breathe",
      "shimmer",
      "bounce",
      "wiggle",
      "flash",
      "tada",
      "flip",
      "jump",
      "swing",
      "float"
    ],
    "type": "string"
  },
  "IconPosition": {
    "enum": [
      "left",
      "right",
      "above",
      "below"
    ],
    "type": "string"
  },
  "IconSearchResponse": {
    "additionalProperties": false,
    "properties": {
      "icons": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "id": {
              "type": "string"
            },
            "label": {
              "type": "string"
            },
            "set": {
              "enum": [
                "line",
                "technology",
                "brand"
              ],
              "type": "string"
            }
          },
          "required": [
            "id",
            "label",
            "set"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "more": {
        "type": "number"
      }
    },
    "required": [
      "icons",
      "more"
    ],
    "type": "object"
  },
  "IconSize": {
    "enum": [
      "sm",
      "md",
      "lg",
      "xl"
    ],
    "type": "string"
  },
  "IconWeight": {
    "enum": [
      "thin",
      "regular",
      "bold"
    ],
    "type": "string"
  },
  "ImageCredit": {
    "additionalProperties": false,
    "properties": {
      "licenseUrl": {
        "type": "string"
      },
      "sourceUrl": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "text",
      "sourceUrl"
    ],
    "type": "object"
  },
  "ImageCrop": {
    "additionalProperties": false,
    "properties": {
      "height": {
        "type": "number"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ImageElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "alt": {
        "type": "string"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "credit": {
        "$ref": "#/components/schemas/ImageCredit"
      },
      "crop": {
        "$ref": "#/components/schemas/ImageCrop"
      },
      "emptyFaceArea": {
        "$ref": "#/components/schemas/ImageFaceArea"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "greyscale": {
        "const": true,
        "type": "boolean"
      },
      "height": {
        "type": "number"
      },
      "heroCaption": {
        "$ref": "#/components/schemas/HeroCaption"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "imageId": {
        "type": [
          "string",
          "null"
        ]
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "mask": {
        "$ref": "#/components/schemas/ImageMask"
      },
      "naturalHeight": {
        "type": "number"
      },
      "naturalWidth": {
        "type": "number"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "objectFit": {
        "enum": [
          "cover",
          "contain"
        ],
        "type": "string"
      },
      "opacity": {
        "type": "number"
      },
      "originalImageId": {
        "type": "string"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "image",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "imageId"
    ],
    "type": "object"
  },
  "ImageFaceArea": {
    "additionalProperties": false,
    "properties": {
      "height": {
        "type": "number"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ImageMask": {
    "enum": [
      "circle",
      "rounded",
      "arch",
      "hexagon",
      "diamond",
      "triangle",
      "star",
      "blob"
    ],
    "type": "string"
  },
  "ImageSummary": {
    "additionalProperties": false,
    "properties": {
      "byteSize": {
        "type": "number"
      },
      "contentType": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "originalName": {
        "type": "string"
      },
      "source": {
        "enum": [
          "mcp",
          "cli"
        ],
        "type": "string"
      },
      "team": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "name"
        ],
        "type": "object"
      },
      "width": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "contentType",
      "byteSize",
      "width",
      "height",
      "createdAt"
    ],
    "type": "object"
  },
  "InfographicShow": {
    "enum": [
      "full",
      "framed",
      "split",
      "scroll",
      "gallery",
      "lightbox"
    ],
    "type": "string"
  },
  "ItemPart": {
    "properties": {
      "kind": {
        "type": "string"
      }
    },
    "required": [
      "kind"
    ],
    "type": "object"
  },
  "ItemPick": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ItemRefKind"
      },
      {
        "const": "target",
        "type": "string"
      }
    ]
  },
  "ItemRef": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/ItemRefKind"
      }
    },
    "required": [
      "kind",
      "id"
    ],
    "type": "object"
  },
  "ItemRefKind": {
    "enum": [
      "tab",
      "snapshot",
      "connection",
      "template",
      "person"
    ],
    "type": "string"
  },
  "ItemRuleBody": {
    "additionalProperties": false,
    "properties": {
      "chain": {
        "type": "boolean"
      },
      "conditions": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "name": {
        "type": "string"
      },
      "steps": {
        "items": {
          "$ref": "#/components/schemas/ItemPart"
        },
        "type": "array"
      },
      "timeZone": {
        "type": "string"
      },
      "trigger": {
        "$ref": "#/components/schemas/ItemPart"
      }
    },
    "required": [
      "name",
      "trigger",
      "conditions",
      "steps",
      "chain",
      "timeZone"
    ],
    "type": "object"
  },
  "JsonValue": {
    "anyOf": [
      {
        "type": "string"
      },
      {
        "type": "number"
      },
      {
        "type": "boolean"
      },
      {
        "type": "null"
      },
      {
        "items": {
          "$ref": "#/components/schemas/JsonValue"
        },
        "type": "array"
      },
      {
        "additionalProperties": {
          "$ref": "#/components/schemas/JsonValue"
        },
        "type": "object"
      }
    ]
  },
  "Layer": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "opacity": {
        "type": "number"
      },
      "visible": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "LayoutText": {
    "additionalProperties": false,
    "description": "What a change gives a layout's slots: a slot left out keeps the layout's sample.",
    "properties": {
      "body": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "bullets": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "figures": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "subtitle": {
        "type": "string"
      },
      "table": {
        "items": {
          "items": {
            "type": "string"
          },
          "type": "array"
        },
        "type": "array"
      },
      "title": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "LayoutView": {
    "additionalProperties": false,
    "properties": {
      "arrows": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "from": {
              "type": "string"
            },
            "ref": {
              "type": "string"
            },
            "style": {
              "type": "string"
            },
            "to": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "from",
            "to",
            "style"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "boxes": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "h": {
              "type": "number"
            },
            "r": {
              "type": "number"
            },
            "ref": {
              "type": "string"
            },
            "w": {
              "type": "number"
            },
            "x": {
              "type": "number"
            },
            "y": {
              "type": "number"
            }
          },
          "required": [
            "ref",
            "x",
            "y",
            "w",
            "h",
            "r"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "origin": {
        "additionalProperties": false,
        "properties": {
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          }
        },
        "required": [
          "x",
          "y"
        ],
        "type": "object"
      },
      "rows": {
        "anyOf": [
          {
            "items": {
              "additionalProperties": false,
              "properties": {
                "container": {
                  "type": [
                    "string",
                    "null"
                  ]
                },
                "rows": {
                  "items": {
                    "items": {
                      "type": "string"
                    },
                    "type": "array"
                  },
                  "type": "array"
                }
              },
              "required": [
                "container",
                "rows"
              ],
              "type": "object"
            },
            "type": "array"
          },
          {
            "type": "null"
          }
        ]
      }
    },
    "required": [
      "header",
      "origin",
      "boxes",
      "arrows",
      "rows",
      "elision"
    ],
    "type": "object"
  },
  "LegendItem": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "label": {
        "type": "string"
      }
    },
    "required": [
      "label"
    ],
    "type": "object"
  },
  "LineSeries": {
    "additionalProperties": false,
    "properties": {
      "axis": {
        "const": "right",
        "type": "string"
      },
      "color": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "values": {
        "items": {
          "type": "number"
        },
        "type": "array"
      }
    },
    "required": [
      "name",
      "values"
    ],
    "type": "object"
  },
  "LinkBoardCountBy": {
    "enum": [
      "column",
      "label",
      "assignee",
      "priority"
    ],
    "type": "string"
  },
  "LinkCardElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "meta": {
        "$ref": "#/components/schemas/LinkCardMeta"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "link-card",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "LinkCardMeta": {
    "additionalProperties": false,
    "properties": {
      "favicon": {
        "type": "string"
      },
      "image": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url"
    ],
    "type": "object"
  },
  "LintCode": {
    "enum": [
      "label-overflow",
      "text-overflow"
    ],
    "type": "string"
  },
  "LintFinding": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "$ref": "#/components/schemas/LintCode"
      },
      "fix": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "refs": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "severity": {
        "$ref": "#/components/schemas/LintSeverity"
      }
    },
    "required": [
      "code",
      "severity",
      "refs",
      "message",
      "fix"
    ],
    "type": "object"
  },
  "LintMeasures": {
    "additionalProperties": false,
    "properties": {
      "boxes": {
        "type": "number"
      },
      "extent": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "height": {
                "type": "number"
              },
              "width": {
                "type": "number"
              }
            },
            "required": [
              "width",
              "height"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "texts": {
        "type": "number"
      }
    },
    "required": [
      "extent",
      "boxes",
      "texts"
    ],
    "type": "object"
  },
  "LintReport": {
    "additionalProperties": false,
    "properties": {
      "counts": {
        "additionalProperties": false,
        "properties": {
          "error": {
            "type": "number"
          },
          "info": {
            "type": "number"
          },
          "warning": {
            "type": "number"
          }
        },
        "required": [
          "error",
          "warning",
          "info"
        ],
        "type": "object"
      },
      "findings": {
        "items": {
          "$ref": "#/components/schemas/LintFinding"
        },
        "type": "array"
      },
      "measures": {
        "$ref": "#/components/schemas/LintMeasures"
      }
    },
    "required": [
      "measures",
      "findings",
      "counts"
    ],
    "type": "object"
  },
  "LintSeverity": {
    "enum": [
      "error",
      "warning",
      "info"
    ],
    "type": "string"
  },
  "LiveEmbedApp": {
    "enum": [
      "livediagram",
      "liveplanner",
      "livedocuments",
      "livedesign",
      "liveknowledge"
    ],
    "type": "string"
  },
  "LiveItem": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "$ref": "#/components/schemas/LiveEmbedApp"
      },
      "itemId": {
        "type": "string"
      }
    },
    "required": [
      "app",
      "itemId"
    ],
    "type": "object"
  },
  "LiveTab": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name"
    ],
    "type": "object"
  },
  "LogoMarkId": {
    "enum": [
      "orbit",
      "summit",
      "bloom",
      "strata",
      "tide",
      "hexa",
      "spark",
      "arch",
      "link",
      "facet",
      "sprout",
      "quad"
    ],
    "type": "string"
  },
  "MediaAnimation": {
    "enum": [
      "kenburns",
      "zoom",
      "pan",
      "tilt",
      "develop",
      "focus",
      "wipe",
      "iris",
      "sheen"
    ],
    "type": "string"
  },
  "NodeOverrides": {
    "additionalProperties": false,
    "properties": {
      "phone": {
        "$ref": "#/components/schemas/NodeProps"
      },
      "tablet": {
        "$ref": "#/components/schemas/NodeProps"
      }
    },
    "type": "object"
  },
  "NodeProps": {
    "additionalProperties": false,
    "description": "Every style and content property a node may carry. One flat bag, so an override is a Partial of it. A node reads only the props that mean something for its type; the rest are ignored.",
    "properties": {
      "align": {
        "enum": [
          "start",
          "center",
          "end",
          "stretch"
        ],
        "type": "string"
      },
      "alt": {
        "type": "string"
      },
      "anim": {
        "$ref": "#/components/schemas/SiteAnim",
        "description": "Its entrance as it scrolls into view (animation.md); Desktop's only, the same at every size. Absent is none."
      },
      "art": {
        "$ref": "#/components/schemas/ArtKind"
      },
      "aspect": {
        "description": "Width over height ('16/9', '4/3', '1/1', '3/4', '21/9'), or 'auto' for the picture's own; absent is 4:3.",
        "type": "string"
      },
      "background": {
        "$ref": "#/components/schemas/SiteBackground"
      },
      "bgArt": {
        "$ref": "#/components/schemas/ArtKind",
        "description": "The built-in picture drawn while `bgSrc` is absent."
      },
      "bgFit": {
        "description": "`cover` fills the box, cropped; `contain` shows all of it. Absent is cover.",
        "enum": [
          "cover",
          "contain"
        ],
        "type": "string"
      },
      "bgFocus": {
        "$ref": "#/components/schemas/BgFocus",
        "description": "The part kept in view when cropped. Absent is center."
      },
      "bgMedia": {
        "$ref": "#/components/schemas/BgMedia",
        "description": "Picture or video behind the content; absent is none (the other bg props are kept, unshown)."
      },
      "bgOpacity": {
        "description": "How much of the picture or video shows, 0 to 100 per cent, apart from the content's `opacity`. Absent is 100.",
        "type": "number"
      },
      "bgOriginalSrc": {
        "description": "The background picture `bgSrc` was cut out of by Remove Background, for Restore Background (as `originalSrc`).",
        "type": "string"
      },
      "bgOverlay": {
        "$ref": "#/components/schemas/ColourRef",
        "description": "A tint over the picture so the words read; the words follow it. Absent is none."
      },
      "bgOverlayOpacity": {
        "description": "The tint's strength, 0 to 90 per cent. Absent is 50.",
        "type": "number"
      },
      "bgSrc": {
        "description": "The background picture (a picture address, as `src`), or a video's poster.",
        "type": "string"
      },
      "bgVideo": {
        "description": "An https address of an MP4 or WebM file: muted, looping, inline; never on a phone or under reduced motion.",
        "type": "string"
      },
      "bleed": {
        "description": "A box straight in its section that runs past the section's width to the window's edges (Filmstrip's strip), while the rest of the section keeps its column, lined up with its neighbours'.",
        "type": "boolean"
      },
      "border": {
        "$ref": "#/components/schemas/ColourRef"
      },
      "color": {
        "$ref": "#/components/schemas/ColourRef"
      },
      "columns": {
        "description": "Grid columns at Desktop (1 to 6). Tablet and Phone derive theirs unless overridden.",
        "type": "number"
      },
      "direction": {
        "enum": [
          "row",
          "column",
          "grid"
        ],
        "type": "string"
      },
      "equalHeight": {
        "description": "A row's or grid's children all as tall as the tallest, each one's last button or link at its foot.",
        "type": "boolean"
      },
      "fieldKind": {
        "enum": [
          "text",
          "email",
          "textarea",
          "select"
        ],
        "type": "string"
      },
      "fit": {
        "description": "`cover` fills the frame, cropping the picture (Fill); `contain` shows all of it (Fit). Absent is cover.",
        "enum": [
          "cover",
          "contain"
        ],
        "type": "string"
      },
      "gap": {
        "$ref": "#/components/schemas/SpaceToken"
      },
      "grow": {
        "description": "A child's share of its row (1 is equal; 2 takes twice the room).",
        "type": "number"
      },
      "hidden": {
        "description": "Hidden at this breakpoint (and, by the cascade, smaller ones).",
        "type": "boolean"
      },
      "hover": {
        "$ref": "#/components/schemas/HoverEffect",
        "description": "Its effect under the pointer: a button's, a group's or a picture's. Absent is none."
      },
      "icon": {
        "type": "string"
      },
      "imageWidth": {
        "description": "A fixed width in px (at most the space it sits in); absent fills the width it is given.",
        "type": "number"
      },
      "justify": {
        "enum": [
          "start",
          "center",
          "end",
          "between"
        ],
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/SiteLink"
      },
      "logo": {
        "description": "Drawn as a logo: as tall as its section's Logo Height, its width its own, never cropped, no ground. With no picture and no mark it draws nothing, and its item's words show in its place.",
        "type": "boolean"
      },
      "logoHeight": {
        "description": "A Logos section's logo height in px, 20 to 96. Absent is 36.",
        "type": "number"
      },
      "logoTone": {
        "description": "A Logos section's colours: `original` as drawn, `mono` greyscale and soft until pointed at. Absent is mono.",
        "enum": [
          "original",
          "mono"
        ],
        "type": "string"
      },
      "mark": {
        "$ref": "#/components/schemas/LogoMarkId",
        "description": "The built-in logo mark a logo draws while it has no picture (logo-marks.ts)."
      },
      "marquee": {
        "description": "A row that scrolls sideways without end, its children repeated, pausing under the pointer; still and wrapped under reduced motion, a still theme and in the editor.",
        "type": "boolean"
      },
      "measure": {
        "description": "Longest line, in characters (a readable measure).",
        "type": "number"
      },
      "nowrap": {
        "description": "Kept on one line, never broken (a price, a date, a short label beside a title).",
        "type": "boolean"
      },
      "opacity": {
        "description": "How much of the node shows, 0 to 100 per cent (a section's: the whole of it). Absent is 100.",
        "type": "number"
      },
      "originalSrc": {
        "description": "The picture `src` was cut out of by Remove Background (site-editor.md \"Right panel\", Remove Background): a picture address as `src`, kept so Restore Background brings it back. Never published.",
        "type": "string"
      },
      "padding": {
        "$ref": "#/components/schemas/SpaceToken"
      },
      "phoneLayout": {
        "$ref": "#/components/schemas/PhoneLayout",
        "description": "How a row or grid lays out on a phone. Absent is `stack` (one column)."
      },
      "placeholder": {
        "type": "string"
      },
      "radius": {
        "description": "Corners: `theme` follows the theme's shape; `pill` is fully round; `none` is square. Absent is none.",
        "enum": [
          "none",
          "theme",
          "pill"
        ],
        "type": "string"
      },
      "reveal": {
        "description": "The reveal as this node scrolls in: `theme` follows the theme's motion. Absent is none.",
        "enum": [
          "theme",
          "none"
        ],
        "type": "string"
      },
      "reverse": {
        "description": "A row drawn right to left: its last child first (alternating feature rows). A row that becomes a column on a phone stacks in its own order, so the words still come before or after the picture the same way each time.",
        "type": "boolean"
      },
      "ruled": {
        "description": "A grid drawn as a ruled wall: no gap, hairlines in the rule colour between and round its children.",
        "type": "boolean"
      },
      "spacing": {
        "$ref": "#/components/schemas/SectionSpacing"
      },
      "src": {
        "type": "string"
      },
      "tall": {
        "description": "The section fills the window's height (a hero).",
        "type": "boolean"
      },
      "text": {
        "type": "string"
      },
      "textAlign": {
        "enum": [
          "start",
          "center",
          "end"
        ],
        "type": "string"
      },
      "textStyle": {
        "$ref": "#/components/schemas/TextStyleId"
      },
      "variant": {
        "enum": [
          "primary",
          "secondary",
          "ghost"
        ],
        "type": "string"
      },
      "width": {
        "$ref": "#/components/schemas/ContentWidth"
      },
      "wrap": {
        "description": "A row's children wrap onto new lines instead of shrinking.",
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "NodeType": {
    "enum": [
      "section",
      "stack",
      "text",
      "button",
      "link",
      "image",
      "icon",
      "divider",
      "nav",
      "field"
    ],
    "type": "string"
  },
  "OutlineNode": {
    "additionalProperties": false,
    "properties": {
      "attributes": {
        "items": {
          "$ref": "#/components/schemas/ViewAttributeJson"
        },
        "type": "array"
      },
      "children": {
        "items": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/OutlineNode"
            },
            {
              "$ref": "#/components/schemas/FreehandRunJson"
            }
          ]
        },
        "type": "array"
      },
      "collapsed": {
        "type": "number"
      },
      "edges": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "summary": {
        "type": [
          "string",
          "null"
        ]
      },
      "unknown": {
        "type": "boolean"
      }
    },
    "required": [
      "ref",
      "id",
      "kind",
      "unknown",
      "label",
      "summary",
      "attributes",
      "edges",
      "children",
      "collapsed"
    ],
    "type": "object"
  },
  "OutlineView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "nodes": {
        "items": {
          "anyOf": [
            {
              "$ref": "#/components/schemas/OutlineNode"
            },
            {
              "$ref": "#/components/schemas/FreehandRunJson"
            }
          ]
        },
        "type": "array"
      },
      "ownLineArrows": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "nodes",
      "ownLineArrows",
      "elision"
    ],
    "type": "object"
  },
  "OverviewTab": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "outOfScope": {
            "const": true,
            "type": "boolean"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "outOfScope",
          "ref"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "counts": {
            "additionalProperties": false,
            "properties": {
              "arrows": {
                "type": "number"
              },
              "boxes": {
                "type": "number"
              },
              "frames": {
                "type": "number"
              }
            },
            "required": [
              "boxes",
              "frames",
              "arrows"
            ],
            "type": "object"
          },
          "elements": {
            "type": "number"
          },
          "finish": {
            "$ref": "#/components/schemas/Finish"
          },
          "hidden": {
            "type": "number"
          },
          "outOfScope": {
            "const": false,
            "type": "boolean"
          },
          "pages": {
            "additionalProperties": false,
            "properties": {
              "kinds": {
                "additionalProperties": false,
                "properties": {
                  "wireframe": {
                    "type": "number"
                  }
                },
                "type": "object"
              },
              "pages": {
                "type": "number"
              }
            },
            "required": [
              "pages",
              "kinds"
            ],
            "type": "object"
          },
          "rev": {
            "type": [
              "number",
              "null"
            ]
          },
          "tab": {
            "additionalProperties": false,
            "properties": {
              "id": {
                "type": "string"
              },
              "kind": {
                "$ref": "#/components/schemas/TabKind"
              },
              "name": {
                "type": "string"
              },
              "ref": {
                "type": "string"
              }
            },
            "required": [
              "id",
              "ref",
              "name",
              "kind"
            ],
            "type": "object"
          },
          "threads": {
            "additionalProperties": false,
            "properties": {
              "open": {
                "type": "number"
              },
              "total": {
                "type": "number"
              }
            },
            "required": [
              "open",
              "total"
            ],
            "type": "object"
          },
          "unknown": {
            "type": "number"
          },
          "view": {
            "$ref": "#/components/schemas/ViewName"
          }
        },
        "required": [
          "counts",
          "elements",
          "hidden",
          "outOfScope",
          "rev",
          "tab",
          "threads",
          "unknown",
          "view"
        ],
        "type": "object"
      }
    ]
  },
  "OverviewView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "site": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "savedAt": {
            "type": "number"
          },
          "tabs": {
            "type": "number"
          }
        },
        "required": [
          "id",
          "name",
          "savedAt",
          "tabs"
        ],
        "type": "object"
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/OverviewTab"
        },
        "type": "array"
      }
    },
    "required": [
      "site",
      "tabs",
      "elision"
    ],
    "type": "object"
  },
  "Padding": {
    "enum": [
      "none",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "Page": {
    "additionalProperties": false,
    "properties": {
      "background": {
        "$ref": "#/components/schemas/PageBackground"
      },
      "bulkFields": {
        "$ref": "#/components/schemas/BulkFields"
      },
      "device": {
        "$ref": "#/components/schemas/WireframeDeviceId"
      },
      "fit": {
        "$ref": "#/components/schemas/PageSides"
      },
      "frameLook": {
        "$ref": "#/components/schemas/WireframeFrameLook"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/PageKind"
      },
      "locked": {
        "const": true,
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "orientation": {
        "$ref": "#/components/schemas/PageOrientation"
      },
      "rowAt": {
        "$ref": "#/components/schemas/RowAt"
      },
      "size": {
        "$ref": "#/components/schemas/PageSizeId"
      },
      "startedBlank": {
        "const": true,
        "type": "boolean"
      },
      "systemBars": {
        "const": false,
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "orientation"
    ],
    "type": "object"
  },
  "PageBackground": {
    "additionalProperties": false,
    "properties": {
      "fill": {
        "$ref": "#/components/schemas/PageFill"
      },
      "pattern": {
        "$ref": "#/components/schemas/PagePattern"
      }
    },
    "type": "object"
  },
  "PageBackgroundInput": {
    "additionalProperties": false,
    "properties": {
      "angle": {
        "type": "number"
      },
      "color": {
        "type": "string"
      },
      "gradient": {
        "items": {
          "type": "string"
        },
        "maxItems": 2,
        "minItems": 2,
        "type": "array"
      },
      "paper": {
        "const": true,
        "type": "boolean"
      },
      "pattern": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/PagePattern"
          },
          {
            "const": "none",
            "type": "string"
          }
        ]
      }
    },
    "type": "object"
  },
  "PageChange": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "background": {
            "$ref": "#/components/schemas/PageBackgroundInput"
          },
          "device": {
            "$ref": "#/components/schemas/WireframeDeviceId"
          },
          "frameLook": {
            "$ref": "#/components/schemas/WireframeFrameLook"
          },
          "kind": {
            "$ref": "#/components/schemas/PageKind"
          },
          "layout": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "op": {
            "const": "add",
            "type": "string"
          },
          "orientation": {
            "$ref": "#/components/schemas/PageOrientation"
          },
          "size": {
            "$ref": "#/components/schemas/PageSizeId"
          },
          "systemBars": {
            "type": "boolean"
          },
          "text": {
            "$ref": "#/components/schemas/LayoutText"
          }
        },
        "required": [
          "kind",
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "background": {
            "$ref": "#/components/schemas/PageBackgroundInput"
          },
          "frameLook": {
            "$ref": "#/components/schemas/WireframeFrameLook"
          },
          "locked": {
            "type": "boolean"
          },
          "name": {
            "type": "string"
          },
          "op": {
            "const": "set",
            "type": "string"
          },
          "orientation": {
            "$ref": "#/components/schemas/PageOrientation"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          },
          "size": {
            "$ref": "#/components/schemas/PageSizeId"
          },
          "systemBars": {
            "type": "boolean"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "layout": {
            "type": "string"
          },
          "op": {
            "const": "layout",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          },
          "text": {
            "$ref": "#/components/schemas/LayoutText"
          }
        },
        "required": [
          "op",
          "page",
          "layout"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "move",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          },
          "to": {
            "type": "number"
          }
        },
        "required": [
          "op",
          "page",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "duplicate",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "delete",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "apply_background_to_all",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/PageRef"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "finish": {
            "$ref": "#/components/schemas/Finish"
          },
          "font": {
            "type": "string"
          },
          "op": {
            "const": "tab_style",
            "type": "string"
          },
          "theme": {
            "type": "string"
          }
        },
        "required": [
          "op"
        ],
        "type": "object"
      }
    ]
  },
  "PageColourFill": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "color": {
            "type": "string"
          },
          "kind": {
            "const": "solid",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "color"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "angle": {
            "type": "number"
          },
          "from": {
            "type": "string"
          },
          "kind": {
            "const": "gradient",
            "type": "string"
          },
          "motion": {
            "$ref": "#/components/schemas/PageMotion"
          },
          "speed": {
            "type": "number"
          },
          "to": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "from",
          "to",
          "angle"
        ],
        "type": "object"
      }
    ]
  },
  "PageFill": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/PageColourFill"
      },
      {
        "$ref": "#/components/schemas/PageImageFill"
      }
    ]
  },
  "PageImageFill": {
    "additionalProperties": false,
    "properties": {
      "blur": {
        "type": "number"
      },
      "credit": {
        "$ref": "#/components/schemas/ImageCredit"
      },
      "imageId": {
        "type": "string"
      },
      "kind": {
        "const": "image",
        "type": "string"
      },
      "overlay": {
        "$ref": "#/components/schemas/PageImageOverlay"
      },
      "position": {
        "$ref": "#/components/schemas/PageImagePosition"
      },
      "preview": {
        "type": "string"
      },
      "tone": {
        "type": "string"
      }
    },
    "required": [
      "kind",
      "imageId"
    ],
    "type": "object"
  },
  "PageImageOverlay": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/PageImageOverlayKind"
      },
      "strength": {
        "type": "number"
      }
    },
    "required": [
      "kind",
      "strength"
    ],
    "type": "object"
  },
  "PageImageOverlayKind": {
    "enum": [
      "light",
      "dark",
      "tint",
      "fade"
    ],
    "type": "string"
  },
  "PageImagePosition": {
    "enum": [
      "top",
      "bottom"
    ],
    "type": "string"
  },
  "PageKind": {
    "const": "wireframe",
    "type": "string"
  },
  "PageLink": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "const": "page",
        "type": "string"
      },
      "pageId": {
        "type": "string"
      },
      "transition": {
        "$ref": "#/components/schemas/PageLinkTransition"
      }
    },
    "required": [
      "kind",
      "pageId"
    ],
    "type": "object"
  },
  "PageLinkTransition": {
    "enum": [
      "instant",
      "slide",
      "dissolve"
    ],
    "type": "string"
  },
  "PageMotion": {
    "enum": [
      "flow",
      "drift",
      "aurora",
      "ripple",
      "ribbons",
      "mesh",
      "starfield",
      "retro-grid",
      "bokeh",
      "waves",
      "spotlight",
      "beams",
      "sunburst",
      "fireflies",
      "snowfall",
      "lava",
      "dot-wave",
      "clouds",
      "warp",
      "orbits",
      "radar",
      "equaliser",
      "confetti",
      "threads"
    ],
    "type": "string"
  },
  "PageOrientation": {
    "enum": [
      "portrait",
      "landscape"
    ],
    "type": "string"
  },
  "PagePattern": {
    "enum": [
      "dots",
      "grid",
      "lines"
    ],
    "type": "string"
  },
  "PageRect": {
    "additionalProperties": false,
    "properties": {
      "height": {
        "type": "number"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "PageRef": {
    "type": [
      "string",
      "number"
    ]
  },
  "PageSides": {
    "additionalProperties": false,
    "properties": {
      "height": {
        "type": "number"
      },
      "width": {
        "type": "number"
      }
    },
    "required": [
      "width",
      "height"
    ],
    "type": "object"
  },
  "PageSizeId": {
    "enum": [
      "a4",
      "device",
      "fit"
    ],
    "type": "string"
  },
  "PageSummary": {
    "additionalProperties": false,
    "properties": {
      "background": {
        "type": [
          "string",
          "null"
        ]
      },
      "device": {
        "$ref": "#/components/schemas/WireframeDeviceId"
      },
      "elements": {
        "type": "number"
      },
      "frameLook": {
        "$ref": "#/components/schemas/WireframeFrameLook"
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/PageKind"
          },
          {
            "type": "null"
          }
        ]
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "orientation": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/PageOrientation"
          },
          {
            "type": "null"
          }
        ]
      },
      "place": {
        "type": "number"
      },
      "rect": {
        "$ref": "#/components/schemas/PageRect"
      },
      "screen": {
        "$ref": "#/components/schemas/PageRect"
      },
      "size": {
        "$ref": "#/components/schemas/PageSizeId"
      },
      "systemBars": {
        "type": "boolean"
      },
      "texts": {
        "items": {
          "$ref": "#/components/schemas/PageText"
        },
        "type": "array"
      }
    },
    "required": [
      "place",
      "id",
      "name",
      "kind",
      "size",
      "orientation",
      "rect",
      "background",
      "locked",
      "elements"
    ],
    "type": "object"
  },
  "PageText": {
    "additionalProperties": false,
    "description": "One text of a laid-out page: its ref, its slot, its words cut short, and `sample` while they are the layout's. A compound element's part names where in the element it is kept (`stats[0].value`), for an edit by ref.",
    "properties": {
      "part": {
        "type": "string"
      },
      "ref": {
        "type": "string"
      },
      "sample": {
        "const": true,
        "type": "boolean"
      },
      "slot": {
        "type": [
          "string",
          "null"
        ]
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "ref",
      "slot",
      "text"
    ],
    "type": "object"
  },
  "PageTransition": {
    "enum": [
      "none",
      "fade",
      "fade-through",
      "slide",
      "push",
      "rise",
      "zoom",
      "wipe"
    ],
    "type": "string"
  },
  "PagesAnswer": {
    "additionalProperties": false,
    "properties": {
      "changesetId": {
        "type": [
          "string",
          "null"
        ]
      },
      "lines": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "pages": {
        "items": {
          "$ref": "#/components/schemas/PageSummary"
        },
        "type": "array"
      },
      "tab": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "rev": {
            "type": "number"
          }
        },
        "required": [
          "id",
          "rev"
        ],
        "type": "object"
      }
    },
    "required": [
      "tab",
      "lines",
      "pages",
      "changesetId"
    ],
    "type": "object"
  },
  "PagesRequest": {
    "additionalProperties": false,
    "properties": {
      "pages": {
        "items": {
          "$ref": "#/components/schemas/PageChange"
        },
        "type": "array"
      }
    },
    "required": [
      "pages"
    ],
    "type": "object"
  },
  "PagesView": {
    "additionalProperties": false,
    "properties": {
      "elision": {
        "$ref": "#/components/schemas/Elision"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "layouts": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "kind": {
              "$ref": "#/components/schemas/PageKind"
            },
            "layouts": {
              "items": {
                "additionalProperties": false,
                "properties": {
                  "id": {
                    "type": "string"
                  },
                  "label": {
                    "type": "string"
                  }
                },
                "required": [
                  "id",
                  "label"
                ],
                "type": "object"
              },
              "type": "array"
            }
          },
          "required": [
            "kind",
            "layouts"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "pages": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "background": {
              "type": [
                "string",
                "null"
              ]
            },
            "device": {
              "$ref": "#/components/schemas/WireframeDeviceId"
            },
            "elements": {
              "type": "number"
            },
            "frameLook": {
              "$ref": "#/components/schemas/WireframeFrameLook"
            },
            "id": {
              "type": "string"
            },
            "kind": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/PageKind"
                },
                {
                  "type": "null"
                }
              ]
            },
            "locked": {
              "type": "boolean"
            },
            "name": {
              "type": [
                "string",
                "null"
              ]
            },
            "orientation": {
              "anyOf": [
                {
                  "$ref": "#/components/schemas/PageOrientation"
                },
                {
                  "type": "null"
                }
              ]
            },
            "place": {
              "type": "number"
            },
            "rect": {
              "$ref": "#/components/schemas/PageRect"
            },
            "refs": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "screen": {
              "$ref": "#/components/schemas/PageRect"
            },
            "size": {
              "$ref": "#/components/schemas/PageSizeId"
            },
            "systemBars": {
              "type": "boolean"
            },
            "texts": {
              "items": {
                "$ref": "#/components/schemas/PageText"
              },
              "type": "array"
            }
          },
          "required": [
            "background",
            "elements",
            "id",
            "kind",
            "locked",
            "name",
            "orientation",
            "place",
            "rect",
            "refs",
            "size"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "pagesMode": {
        "type": "boolean"
      }
    },
    "required": [
      "header",
      "pagesMode",
      "pages",
      "layouts",
      "elision"
    ],
    "type": "object"
  },
  "PairingRequestStatus": {
    "enum": [
      "pending",
      "approved",
      "declined",
      "expired"
    ],
    "type": "string"
  },
  "PaletteRole": {
    "enum": [
      "background",
      "surface",
      "text",
      "muted",
      "accent",
      "accent-ink"
    ],
    "type": "string"
  },
  "ParticipantRecord": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "picture": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "color",
      "createdAt"
    ],
    "type": "object"
  },
  "PathElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "closed": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "fillSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "font": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "nodes": {
        "items": {
          "$ref": "#/components/schemas/PathNode"
        },
        "type": "array"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "rotation": {
        "type": "number"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "subpaths": {
        "items": {
          "items": {
            "$ref": "#/components/schemas/PathNode"
          },
          "type": "array"
        },
        "type": "array"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "path",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "nodes",
      "closed"
    ],
    "type": "object"
  },
  "PathHandleMode": {
    "enum": [
      "corner",
      "mirrored",
      "aligned"
    ],
    "type": "string"
  },
  "PathNode": {
    "additionalProperties": false,
    "properties": {
      "handleIn": {
        "$ref": "#/components/schemas/PathPoint"
      },
      "handleOut": {
        "$ref": "#/components/schemas/PathPoint"
      },
      "mode": {
        "$ref": "#/components/schemas/PathHandleMode"
      },
      "nx": {
        "type": "number"
      },
      "ny": {
        "type": "number"
      }
    },
    "required": [
      "mode",
      "nx",
      "ny"
    ],
    "type": "object"
  },
  "PathPoint": {
    "additionalProperties": false,
    "properties": {
      "nx": {
        "type": "number"
      },
      "ny": {
        "type": "number"
      }
    },
    "required": [
      "nx",
      "ny"
    ],
    "type": "object"
  },
  "PenColourName": {
    "anyOf": [
      {
        "const": "ink",
        "type": "string"
      },
      {
        "const": "grey",
        "type": "string"
      },
      {
        "$ref": "#/components/schemas/HuedPenColourName"
      }
    ]
  },
  "PhoneLayout": {
    "enum": [
      "stack",
      "swipe",
      "two-up"
    ],
    "type": "string"
  },
  "PieAnim": {
    "enum": [
      "grow",
      "pop",
      "spin",
      "pulse"
    ],
    "type": "string"
  },
  "PieSlice": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "label": {
        "type": "string"
      },
      "value": {
        "type": "number"
      }
    },
    "required": [
      "label",
      "value"
    ],
    "type": "object"
  },
  "ProgressAnim": {
    "enum": [
      "fill",
      "pulse",
      "stripes"
    ],
    "type": "string"
  },
  "PyramidVariant": {
    "enum": [
      "pyramid",
      "inverted",
      "funnel"
    ],
    "type": "string"
  },
  "QuickSwatchSlot": {
    "enum": [
      1,
      2,
      3,
      4,
      5,
      6
    ],
    "type": "number"
  },
  "RatingAnim": {
    "enum": [
      "pop",
      "twinkle",
      "pulse",
      "rock"
    ],
    "type": "string"
  },
  "ReactionSummary": {
    "additionalProperties": false,
    "properties": {
      "by": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "count": {
        "type": "number"
      },
      "emoji": {
        "type": "string"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "emoji",
      "name",
      "count",
      "by"
    ],
    "type": "object"
  },
  "RefCandidate": {
    "additionalProperties": false,
    "properties": {
      "kind": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "ref",
      "kind",
      "label"
    ],
    "type": "object"
  },
  "RefErrorBody": {
    "additionalProperties": false,
    "properties": {
      "candidates": {
        "items": {
          "$ref": "#/components/schemas/RefCandidate"
        },
        "type": "array"
      },
      "error": {
        "enum": [
          "target_not_found",
          "target_ambiguous"
        ],
        "type": "string"
      },
      "input": {
        "type": "string"
      },
      "message": {
        "type": "string"
      },
      "stale": {
        "type": "boolean"
      }
    },
    "required": [
      "error",
      "message",
      "input",
      "candidates",
      "stale"
    ],
    "type": "object"
  },
  "ResultLine": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "ends": {
            "items": {
              "type": "string"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "kind": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "mark": {
            "const": "+",
            "type": "string"
          },
          "ref": {
            "type": "string"
          },
          "size": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "styleOf": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "changes": {
            "items": {
              "$ref": "#/components/schemas/FieldChange"
            },
            "type": "array"
          },
          "mark": {
            "const": "~",
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "changes"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ends": {
            "items": {
              "type": "string"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "heldBy": {
            "type": "string"
          },
          "kind": {
            "type": "string"
          },
          "label": {
            "type": "string"
          },
          "mark": {
            "const": "-",
            "type": "string"
          },
          "pinnedTo": {
            "type": "string"
          },
          "reason": {
            "enum": [
              "pinned",
              "unwrapped",
              "held"
            ],
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "kind"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "delta": {
            "items": {
              "type": "number"
            },
            "maxItems": 2,
            "minItems": 2,
            "type": "array"
          },
          "layout": {
            "additionalProperties": false,
            "properties": {
              "direction": {
                "enum": [
                  "down",
                  "right"
                ],
                "type": "string"
              },
              "style": {
                "enum": [
                  "flow",
                  "tree",
                  "mindmap"
                ],
                "type": "string"
              }
            },
            "required": [
              "style"
            ],
            "type": "object"
          },
          "mark": {
            "const": "»",
            "type": "string"
          },
          "reason": {
            "enum": [
              "make room",
              "carried",
              "laid out"
            ],
            "type": "string"
          },
          "refs": {
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "mark",
          "refs",
          "reason"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "joined": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "left": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "mark": {
            "const": "container",
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "mark",
          "ref",
          "joined",
          "left"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "mark": {
            "const": "!",
            "type": "string"
          },
          "warning": {
            "$ref": "#/components/schemas/EditWarning"
          }
        },
        "required": [
          "mark",
          "warning"
        ],
        "type": "object"
      }
    ]
  },
  "RevertKept": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "reason": {
        "enum": [
          "changed",
          "gone",
          "present",
          "order"
        ],
        "type": "string"
      }
    },
    "required": [
      "id",
      "reason"
    ],
    "type": "object"
  },
  "RevertResponse": {
    "additionalProperties": false,
    "properties": {
      "changeset": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/ChangesetWritten"
          },
          {
            "type": "null"
          }
        ]
      },
      "kept": {
        "items": {
          "$ref": "#/components/schemas/RevertKept"
        },
        "type": "array"
      },
      "lint": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/LintReport"
          },
          {
            "type": "null"
          }
        ]
      },
      "reverted": {
        "type": "number"
      }
    },
    "required": [
      "changeset",
      "reverted",
      "kept",
      "lint"
    ],
    "type": "object"
  },
  "RowAt": {
    "additionalProperties": false,
    "properties": {
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "x",
      "y"
    ],
    "type": "object"
  },
  "RunHeading": {
    "enum": [
      1,
      2,
      3
    ],
    "type": "number"
  },
  "RunSize": {
    "enum": [
      "xs",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "SankeyAlign": {
    "description": "Where the end nodes sit: every end node in the last column, or each node at its own step from the start.",
    "enum": [
      "justify",
      "left"
    ],
    "type": "string"
  },
  "SankeyAnim": {
    "description": "Grow sweeps the diagram in from the left; Flow runs a current along every band; Cascade brings the columns in one after another; Pulse sends a slow wave of light across the bands; Rise grows each column's nodes, then fades their bands in. Flow and Pulse loop; the rest play once.",
    "enum": [
      "grow",
      "flow",
      "cascade",
      "pulse",
      "rise"
    ],
    "type": "string"
  },
  "SankeyFlow": {
    "additionalProperties": false,
    "description": "One flow: `value` of something moving from the node named `from` to the node named `to`.",
    "properties": {
      "from": {
        "type": "string"
      },
      "to": {
        "type": "string"
      },
      "value": {
        "type": "number"
      }
    },
    "required": [
      "from",
      "to",
      "value"
    ],
    "type": "object"
  },
  "SankeyLeftover": {
    "description": "Whether a node that sends on less than it receives draws the difference as a band to a Leftover node.",
    "enum": [
      "show",
      "hide"
    ],
    "type": "string"
  },
  "SankeyLinkColor": {
    "description": "How a flow's band is coloured: its source node, its target node, a blend of both, or one quiet grey.",
    "enum": [
      "source",
      "target",
      "gradient",
      "neutral"
    ],
    "type": "string"
  },
  "SankeyNodeStyle": {
    "additionalProperties": false,
    "description": "A node's own settings, by name: its colour, and `leftover: false` when its leftover is switched off (only `false` is ever stored; absent means it draws one while the diagram shows leftovers).",
    "properties": {
      "color": {
        "type": "string"
      },
      "leftover": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      }
    },
    "required": [
      "name"
    ],
    "type": "object"
  },
  "SankeyValueLabel": {
    "description": "What a node's label says under its name.",
    "enum": [
      "value",
      "percent",
      "none"
    ],
    "type": "string"
  },
  "ScreenLink": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/PageLink"
      },
      {
        "$ref": "#/components/schemas/BackLink"
      }
    ]
  },
  "SectionKind": {
    "enum": [
      "header",
      "hero",
      "features",
      "work",
      "text",
      "gallery",
      "testimonials",
      "team",
      "pricing",
      "faq",
      "contact",
      "cta",
      "logos",
      "stats",
      "footer",
      "custom",
      "articles",
      "docs",
      "form",
      "design",
      "diagram",
      "cards",
      "deck",
      "infographic",
      "concept"
    ],
    "type": "string"
  },
  "SectionSource": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "livedocuments",
            "type": "string"
          },
          "count": {
            "description": "How many to list; 0 lists every one.",
            "type": "number"
          },
          "folder": {
            "const": true,
            "description": "A folder of articles, connected whole.",
            "type": "boolean"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "articles",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "postPageId": {
            "description": "The collection page (`/journal/[slug]`) each article fills: its posts. Absent: no posts.",
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/ArticlesShow"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "show",
          "count"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "liveknowledge",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "docs",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/DocsShow",
            "description": "Its layout; absent is `sidebar`."
          },
          "startTab": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "liveplanner",
            "type": "string"
          },
          "code": {
            "description": "The form's public code (liveplanner's form link).",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "form",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/FormShow",
            "description": "Its layout; absent is `stacked`."
          },
          "submit": {
            "description": "The button's words; absent is the form's own (\"Send\").",
            "type": "string"
          },
          "tabId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "tabId",
          "code"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "livedesign",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "design",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "pages": {
            "description": "The pages shown, in order; empty shows every one.",
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "show": {
            "$ref": "#/components/schemas/DesignShow"
          },
          "tabId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "tabId",
          "pages",
          "show"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "livediagram",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "diagram",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/DiagramShow"
          },
          "tabs": {
            "description": "The tabs shown, in the order chosen: 1 to 12. A Show of one tab draws the first.",
            "items": {
              "type": "string"
            },
            "type": "array"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "tabs",
          "show"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "liveplanner",
            "type": "string"
          },
          "board": {
            "description": "One board's cards (its element id); absent: every board's.",
            "type": "string"
          },
          "column": {
            "description": "One column's cards (its status); absent: every column's.",
            "type": "string"
          },
          "count": {
            "description": "How many to draw; 0 draws every one read (up to 100).",
            "type": "number"
          },
          "groupBy": {
            "description": "The column whose values group the rows (Menu and Board).",
            "type": "string"
          },
          "hideDone": {
            "const": true,
            "description": "Leaves out cards in a done column.",
            "type": "boolean"
          },
          "is": {
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "cards",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "reverse": {
            "const": true,
            "type": "boolean"
          },
          "sheet": {
            "description": "One of the plan's sheets: its rows are the cards, and the five settings after it are used in place of the five above.",
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/CardsShow"
          },
          "slots": {
            "additionalProperties": false,
            "description": "Each slot's field or column id, '' for None; a slot left out takes the suggestion.",
            "properties": {
              "badge": {
                "type": "string"
              },
              "body": {
                "type": "string"
              },
              "date": {
                "type": "string"
              },
              "link": {
                "type": "string"
              },
              "picture": {
                "type": "string"
              },
              "price": {
                "type": "string"
              },
              "subtitle": {
                "type": "string"
              },
              "title": {
                "type": "string"
              }
            },
            "type": "object"
          },
          "sort": {
            "$ref": "#/components/schemas/CardsSort"
          },
          "sortBy": {
            "description": "The column the rows are sorted by; absent: the sheet's own order.",
            "type": "string"
          },
          "type": {
            "description": "One card type's cards; absent: every type's.",
            "type": "string"
          },
          "where": {
            "description": "Only the rows whose `where` column reads `is`.",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "sort",
          "count",
          "show"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "livedocuments",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "deck",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/DeckShow"
          },
          "slide": {
            "description": "The slide Featured shows, by its page id; absent: the first.",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "show"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "app": {
            "const": "livedocuments",
            "type": "string"
          },
          "itemId": {
            "type": "string"
          },
          "kind": {
            "const": "infographic",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "show": {
            "$ref": "#/components/schemas/InfographicShow"
          }
        },
        "required": [
          "kind",
          "app",
          "itemId",
          "name",
          "show"
        ],
        "type": "object"
      }
    ],
    "description": "A connected section's link to its source: the source app's item and how it shows. What it draws is read from the source (connected-content.md \"Reading a source\"), never stored here."
  },
  "SectionSpacing": {
    "enum": [
      "none",
      "tight",
      "compact",
      "normal",
      "roomy"
    ],
    "type": "string"
  },
  "ShapeAnimation": {
    "enum": [
      "pulse",
      "blink",
      "glow",
      "trace",
      "gradient",
      "heartbeat",
      "breathe",
      "shimmer",
      "highlight",
      "bounce",
      "wobble",
      "shake",
      "jelly",
      "float",
      "swing"
    ],
    "type": "string"
  },
  "ShapeElement": {
    "additionalProperties": false,
    "properties": {
      "accentEdge": {
        "$ref": "#/components/schemas/AccentEdge"
      },
      "accentEdgeColor": {
        "type": "string"
      },
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "actions": {
        "items": {
          "$ref": "#/components/schemas/ElementAction"
        },
        "type": "array"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "attachAt": {
        "$ref": "#/components/schemas/AttachPoint"
      },
      "attachedTo": {
        "$ref": "#/components/schemas/ElementId"
      },
      "borderRadius": {
        "$ref": "#/components/schemas/BorderRadius"
      },
      "cardHeader": {
        "type": "boolean"
      },
      "cardMedia": {
        "$ref": "#/components/schemas/CardMedia"
      },
      "chartAxis": {
        "type": "boolean"
      },
      "chartLegend": {
        "type": "boolean"
      },
      "chartLegendPosition": {
        "$ref": "#/components/schemas/ChartLegendPosition"
      },
      "chartPalette": {
        "$ref": "#/components/schemas/ChartPaletteId"
      },
      "chartSheetPending": {
        "type": "boolean"
      },
      "chartSheetSource": {
        "$ref": "#/components/schemas/ChartSheetSource"
      },
      "chartValues": {
        "type": "boolean"
      },
      "chartVariant": {
        "$ref": "#/components/schemas/ChartVariant"
      },
      "checklistItems": {
        "items": {
          "$ref": "#/components/schemas/ChecklistItem"
        },
        "type": "array"
      },
      "chipLook": {
        "$ref": "#/components/schemas/ChipLook"
      },
      "code": {
        "type": "string"
      },
      "codeLanguage": {
        "$ref": "#/components/schemas/CodeLanguage"
      },
      "codeTheme": {
        "$ref": "#/components/schemas/CodeThemeId"
      },
      "codeWrap": {
        "type": "boolean"
      },
      "colorPreset": {
        "type": "string"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentEditBy": {
        "type": "string"
      },
      "componentId": {
        "type": "string"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "componentOverrides": {
        "additionalProperties": {
          "$ref": "#/components/schemas/ComponentOverride"
        },
        "type": "object"
      },
      "conceptAnim": {
        "$ref": "#/components/schemas/ConceptAnim"
      },
      "conceptAnimRepeat": {
        "type": "boolean"
      },
      "conceptAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "conceptRows": {
        "items": {
          "$ref": "#/components/schemas/ConceptRow"
        },
        "type": "array"
      },
      "container": {
        "type": "boolean"
      },
      "fillColor": {
        "type": "string"
      },
      "fillSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "fixedSize": {
        "type": "boolean"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "hubSpokes": {
        "type": "boolean"
      },
      "iconAnimation": {
        "$ref": "#/components/schemas/IconAnimation"
      },
      "iconAnimationRepeat": {
        "type": "boolean"
      },
      "iconAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "iconId": {
        "type": "string"
      },
      "iconPosition": {
        "$ref": "#/components/schemas/IconPosition"
      },
      "iconSize": {
        "$ref": "#/components/schemas/IconSize"
      },
      "iconWeight": {
        "$ref": "#/components/schemas/IconWeight"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "legendItems": {
        "items": {
          "$ref": "#/components/schemas/LegendItem"
        },
        "type": "array"
      },
      "lineCategories": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "lineSeries": {
        "items": {
          "$ref": "#/components/schemas/LineSeries"
        },
        "type": "array"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "marker": {
        "$ref": "#/components/schemas/ShapeMarker"
      },
      "markerSize": {
        "$ref": "#/components/schemas/TextSizePreset"
      },
      "navLinks": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "pageSubtitle": {
        "type": "string"
      },
      "pageTitle": {
        "type": "string"
      },
      "penColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "pieAnim": {
        "$ref": "#/components/schemas/PieAnim"
      },
      "pieAnimRepeat": {
        "type": "boolean"
      },
      "pieAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "pieSlices": {
        "items": {
          "$ref": "#/components/schemas/PieSlice"
        },
        "type": "array"
      },
      "pointerAnchor": {
        "$ref": "#/components/schemas/Anchor"
      },
      "pointerTip": {
        "additionalProperties": false,
        "properties": {
          "x": {
            "type": "number"
          },
          "y": {
            "type": "number"
          }
        },
        "required": [
          "x",
          "y"
        ],
        "type": "object"
      },
      "processSteps": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "progress": {
        "type": "number"
      },
      "progressAnim": {
        "$ref": "#/components/schemas/ProgressAnim"
      },
      "progressAnimRepeat": {
        "type": "boolean"
      },
      "progressAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "pyramidVariant": {
        "$ref": "#/components/schemas/PyramidVariant"
      },
      "railCount": {
        "type": "number"
      },
      "railLabels": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "rating": {
        "type": "number"
      },
      "ratingAnim": {
        "$ref": "#/components/schemas/RatingAnim"
      },
      "ratingAnimRepeat": {
        "type": "boolean"
      },
      "ratingAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "sankeyAlign": {
        "$ref": "#/components/schemas/SankeyAlign"
      },
      "sankeyAnim": {
        "$ref": "#/components/schemas/SankeyAnim"
      },
      "sankeyAnimRepeat": {
        "type": "boolean"
      },
      "sankeyAnimSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "sankeyFlows": {
        "items": {
          "$ref": "#/components/schemas/SankeyFlow"
        },
        "type": "array"
      },
      "sankeyLeftover": {
        "$ref": "#/components/schemas/SankeyLeftover"
      },
      "sankeyLeftoverName": {
        "type": "string"
      },
      "sankeyLinkColor": {
        "$ref": "#/components/schemas/SankeyLinkColor"
      },
      "sankeyNodes": {
        "items": {
          "$ref": "#/components/schemas/SankeyNodeStyle"
        },
        "type": "array"
      },
      "sankeyUnit": {
        "type": "string"
      },
      "sankeyValueLabel": {
        "$ref": "#/components/schemas/SankeyValueLabel"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "shape": {
        "$ref": "#/components/schemas/ShapeKind"
      },
      "stackAlign": {
        "$ref": "#/components/schemas/StackAlign"
      },
      "stackColumns": {
        "type": "number"
      },
      "stackDirection": {
        "$ref": "#/components/schemas/StackDirection"
      },
      "stackGap": {
        "type": "number"
      },
      "stackPadding": {
        "type": "number"
      },
      "stats": {
        "items": {
          "$ref": "#/components/schemas/StatItem"
        },
        "type": "array"
      },
      "stepSequence": {
        "type": "boolean"
      },
      "stickerId": {
        "type": "string"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "tags": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textScale": {
        "type": "number"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "themeLockFill": {
        "type": "boolean"
      },
      "type": {
        "const": "shape",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "windowTabId": {
        "type": "string"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "shape",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ShapeKind": {
    "enum": [
      "square",
      "circle",
      "diamond",
      "cylinder",
      "parallelogram",
      "hexagon",
      "document",
      "page",
      "banner",
      "callout",
      "card",
      "badge",
      "step",
      "pointer-note",
      "stack",
      "layer-stack",
      "pyramid",
      "cycle",
      "hub",
      "onion",
      "chevrons",
      "stat-row",
      "process",
      "site-header",
      "tab-window",
      "instance",
      "stadium",
      "cloud",
      "triangle",
      "trapezoid",
      "star",
      "speech-bubble",
      "frame",
      "browser",
      "monitor",
      "laptop",
      "phone",
      "tablet",
      "foldable",
      "smartwatch",
      "progress-bar",
      "progress-ring",
      "timeline-rail",
      "rating",
      "pie-chart",
      "bar-chart",
      "line-chart",
      "code-block",
      "checklist",
      "legend",
      "sankey",
      "icon",
      "sticker"
    ],
    "type": "string"
  },
  "ShapeMarker": {
    "enum": [
      "green-circle",
      "orange-circle",
      "red-circle",
      "checkbox-unchecked",
      "checkbox-checked"
    ],
    "type": "string"
  },
  "ShareLink": {
    "additionalProperties": false,
    "properties": {
      "code": {
        "type": "string"
      },
      "createdAt": {
        "type": "number"
      },
      "expiresAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "expiry": {
        "$ref": "#/components/schemas/ShareLinkExpiry"
      },
      "role": {
        "$ref": "#/components/schemas/ShareRole"
      },
      "siteId": {
        "type": "string"
      },
      "tabId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "code",
      "siteId",
      "role",
      "createdAt",
      "expiry",
      "expiresAt",
      "tabId"
    ],
    "type": "object"
  },
  "ShareLinkExpiry": {
    "enum": [
      "never",
      "week",
      "month",
      "sixMonths"
    ],
    "type": "string"
  },
  "ShareRole": {
    "$ref": "#/components/schemas/AccessLevel"
  },
  "SharedTabsSummary": {
    "additionalProperties": false,
    "properties": {
      "sites": {
        "type": "number"
      },
      "tabs": {
        "type": "number"
      }
    },
    "required": [
      "tabs",
      "sites"
    ],
    "type": "object"
  },
  "ShowSelectedView": {
    "additionalProperties": false,
    "properties": {
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "selected": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "container": {
              "anyOf": [
                {
                  "additionalProperties": false,
                  "properties": {
                    "kind": {
                      "type": "string"
                    },
                    "label": {
                      "type": [
                        "string",
                        "null"
                      ]
                    },
                    "ref": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "ref",
                    "kind",
                    "label"
                  ],
                  "type": "object"
                },
                {
                  "type": "null"
                }
              ]
            },
            "fields": {
              "additionalProperties": {},
              "type": "object"
            },
            "incoming": {
              "items": {
                "$ref": "#/components/schemas/ViewEdgeJson"
              },
              "type": "array"
            },
            "kind": {
              "type": "string"
            },
            "omitted": {
              "items": {
                "type": "string"
              },
              "type": "array"
            },
            "outgoing": {
              "items": {
                "$ref": "#/components/schemas/ViewEdgeJson"
              },
              "type": "array"
            },
            "ref": {
              "type": "string"
            }
          },
          "required": [
            "ref",
            "kind",
            "container",
            "fields",
            "incoming",
            "outgoing",
            "omitted"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "header",
      "selected"
    ],
    "type": "object"
  },
  "ShowView": {
    "additionalProperties": false,
    "properties": {
      "container": {
        "anyOf": [
          {
            "additionalProperties": false,
            "properties": {
              "kind": {
                "type": "string"
              },
              "label": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "ref": {
                "type": "string"
              }
            },
            "required": [
              "ref",
              "kind",
              "label"
            ],
            "type": "object"
          },
          {
            "type": "null"
          }
        ]
      },
      "fields": {
        "additionalProperties": {},
        "type": "object"
      },
      "header": {
        "$ref": "#/components/schemas/ViewHeader"
      },
      "incoming": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "kind": {
        "type": "string"
      },
      "omitted": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "outgoing": {
        "items": {
          "$ref": "#/components/schemas/ViewEdgeJson"
        },
        "type": "array"
      },
      "ref": {
        "type": "string"
      }
    },
    "required": [
      "header",
      "ref",
      "kind",
      "container",
      "fields",
      "incoming",
      "outgoing",
      "omitted"
    ],
    "type": "object"
  },
  "Site": {
    "additionalProperties": false,
    "description": "A whole site: on `Tab.site`.",
    "properties": {
      "components": {
        "items": {
          "$ref": "#/components/schemas/SiteComponent"
        },
        "type": "array"
      },
      "pages": {
        "description": "Its pages, in the Pages panel's and the navigation's order; exactly one has the route `/`.",
        "items": {
          "$ref": "#/components/schemas/SitePage"
        },
        "type": "array"
      },
      "sections": {
        "description": "Every section, site-wide ones included; a page's sections are those with its id, in this list's order.",
        "items": {
          "$ref": "#/components/schemas/SiteSection"
        },
        "type": "array"
      },
      "settings": {
        "$ref": "#/components/schemas/SiteSettings"
      },
      "theme": {
        "$ref": "#/components/schemas/SiteTheme"
      },
      "v": {
        "const": 1,
        "description": "The format version; 1.",
        "type": "number"
      }
    },
    "required": [
      "v",
      "settings",
      "theme",
      "pages",
      "sections"
    ],
    "type": "object"
  },
  "SiteAnim": {
    "additionalProperties": false,
    "properties": {
      "delay": {
        "description": "ms before it starts, 0 to 3000; absent is none.",
        "type": "number"
      },
      "duration": {
        "description": "ms, 100 to 3000; absent is the theme's.",
        "type": "number"
      },
      "easing": {
        "$ref": "#/components/schemas/AnimEasing"
      },
      "effect": {
        "$ref": "#/components/schemas/AnimEffect"
      },
      "repeat": {
        "const": true,
        "description": "Plays each time it comes into view; absent plays once.",
        "type": "boolean"
      },
      "stagger": {
        "description": "A group's or section's children play in turn, this many ms apart (20 to 1000); absent: the box at once.",
        "type": "number"
      }
    },
    "required": [
      "effect"
    ],
    "type": "object"
  },
  "SiteBackground": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/ColourRef"
      },
      {
        "$ref": "#/components/schemas/SiteFill"
      }
    ],
    "description": "A box's background: one colour, or a fill. A picture or video lies over it (`bgMedia`)."
  },
  "SiteBreakpointInput": {
    "enum": [
      "desktop",
      "tablet",
      "phone"
    ],
    "type": "string"
  },
  "SiteButtonInput": {
    "additionalProperties": false,
    "properties": {
      "email": {
        "type": "string"
      },
      "page": {
        "$ref": "#/components/schemas/SitePageRef"
      },
      "text": {
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "text"
    ],
    "type": "object"
  },
  "SiteChange": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "blank": {
            "type": "boolean"
          },
          "described": {
            "description": "Describe It's reply, read by the route with the editor's reader.",
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "op": {
            "const": "start",
            "type": "string"
          },
          "replace": {
            "type": "boolean"
          },
          "template": {
            "type": "string"
          }
        },
        "required": [
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "nav": {
            "type": "boolean"
          },
          "op": {
            "const": "add_page",
            "type": "string"
          },
          "route": {
            "type": "string"
          },
          "sections": {
            "items": {
              "$ref": "#/components/schemas/SiteSectionInput"
            },
            "type": "array"
          },
          "title": {
            "type": "string"
          }
        },
        "required": [
          "op",
          "title"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "description": {
            "type": [
              "string",
              "null"
            ]
          },
          "home": {
            "type": "boolean"
          },
          "nav": {
            "type": "boolean"
          },
          "noIndex": {
            "type": "boolean"
          },
          "op": {
            "const": "set_page",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          },
          "route": {
            "type": "string"
          },
          "title": {
            "type": "string"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "move_page",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          },
          "to": {
            "type": "number"
          }
        },
        "required": [
          "op",
          "page",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "duplicate_page",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "remove_page",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          }
        },
        "required": [
          "op",
          "page"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "type": "number"
          },
          "content": {
            "$ref": "#/components/schemas/SiteContentInput"
          },
          "op": {
            "const": "add_section",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          },
          "variant": {
            "type": "string"
          }
        },
        "required": [
          "op",
          "variant"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "move_section",
            "type": "string"
          },
          "page": {
            "$ref": "#/components/schemas/SitePageRef"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          },
          "to": {
            "type": "number"
          }
        },
        "required": [
          "op",
          "section",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "duplicate_section",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "remove_section",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "swap_section",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          },
          "variant": {
            "type": "string"
          }
        },
        "required": [
          "op",
          "section"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "content": {
            "$ref": "#/components/schemas/SiteContentInput"
          },
          "op": {
            "const": "fill_section",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section",
          "content"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "content": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/SiteItemInput"
              },
              {
                "additionalProperties": false,
                "properties": {
                  "meta": {
                    "type": "string"
                  },
                  "title": {
                    "type": "string"
                  }
                },
                "type": "object"
              }
            ]
          },
          "group": {
            "$ref": "#/components/schemas/SiteItemGroupInput"
          },
          "item": {
            "$ref": "#/components/schemas/SiteItemRef",
            "description": "The new one goes after this item; absent, at the end."
          },
          "op": {
            "const": "add_item",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "group": {
            "$ref": "#/components/schemas/SiteItemGroupInput"
          },
          "item": {
            "$ref": "#/components/schemas/SiteItemRef"
          },
          "op": {
            "const": "duplicate_item",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section",
          "item"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "group": {
            "$ref": "#/components/schemas/SiteItemGroupInput"
          },
          "item": {
            "$ref": "#/components/schemas/SiteItemRef"
          },
          "op": {
            "const": "remove_item",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section",
          "item"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "group": {
            "$ref": "#/components/schemas/SiteItemGroupInput"
          },
          "item": {
            "$ref": "#/components/schemas/SiteItemRef"
          },
          "op": {
            "const": "move_item",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          },
          "to": {
            "type": "number"
          }
        },
        "required": [
          "op",
          "section",
          "item",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "$ref": "#/components/schemas/SiteBreakpointInput"
          },
          "node": {
            "type": "string"
          },
          "op": {
            "const": "set_node",
            "type": "string"
          },
          "props": {
            "additionalProperties": {},
            "type": "object"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section",
          "node",
          "props"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "at": {
            "enum": [
              "tablet",
              "phone"
            ],
            "type": "string"
          },
          "keys": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "node": {
            "type": "string"
          },
          "op": {
            "const": "reset_node",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section",
          "node",
          "at",
          "keys"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "baseSize": {
            "type": "number"
          },
          "body": {
            "type": "string"
          },
          "capitals": {
            "type": "boolean"
          },
          "darkMode": {
            "type": "string"
          },
          "fixContrast": {
            "type": "boolean"
          },
          "heading": {
            "type": "string"
          },
          "headingWeight": {
            "type": "number"
          },
          "locks": {
            "items": {
              "type": "string"
            },
            "type": "array"
          },
          "motion": {
            "type": "string"
          },
          "op": {
            "const": "theme",
            "type": "string"
          },
          "palette": {
            "additionalProperties": {
              "type": "string"
            },
            "type": "object"
          },
          "preset": {
            "type": "string"
          },
          "scale": {
            "type": "number"
          },
          "shape": {
            "type": "string"
          },
          "transition": {
            "type": "string"
          },
          "transitionSpeed": {
            "type": "string"
          }
        },
        "required": [
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "description": {
            "type": [
              "string",
              "null"
            ]
          },
          "language": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "op": {
            "const": "settings",
            "type": "string"
          }
        },
        "required": [
          "op"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "connect",
            "type": "string"
          },
          "postsUnder": {
            "type": [
              "string",
              "null"
            ]
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          },
          "source": {
            "additionalProperties": {},
            "type": "object"
          }
        },
        "required": [
          "op",
          "section",
          "source"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "op": {
            "const": "disconnect",
            "type": "string"
          },
          "section": {
            "$ref": "#/components/schemas/SiteSectionRef"
          }
        },
        "required": [
          "op",
          "section"
        ],
        "type": "object"
      }
    ]
  },
  "SiteChangesAnswer": {
    "additionalProperties": false,
    "properties": {
      "checks": {
        "description": "Route problems and failing contrast pairs, as the editor shows them; empty when all is well.",
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "lines": {
        "description": "One line a change: `+` added, `~` changed, `-` removed.",
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "pages": {
        "items": {
          "$ref": "#/components/schemas/SitePageLine"
        },
        "type": "array"
      },
      "tab": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "rev": {
            "type": "number"
          }
        },
        "required": [
          "id",
          "rev"
        ],
        "type": "object"
      }
    },
    "required": [
      "tab",
      "lines",
      "pages",
      "checks"
    ],
    "type": "object"
  },
  "SiteChangesRequest": {
    "additionalProperties": false,
    "properties": {
      "changes": {
        "items": {
          "$ref": "#/components/schemas/SiteChange"
        },
        "type": "array"
      }
    },
    "required": [
      "changes"
    ],
    "type": "object"
  },
  "SiteCommentThread": {
    "additionalProperties": false,
    "properties": {
      "comments": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "ai": {
              "const": true,
              "type": "boolean"
            },
            "authorColor": {
              "type": "string"
            },
            "authorId": {
              "type": "string"
            },
            "authorName": {
              "type": "string"
            },
            "createdAt": {
              "type": "number"
            },
            "editedAt": {
              "type": "number"
            },
            "id": {
              "type": "string"
            },
            "mentions": {
              "items": {
                "$ref": "#/components/schemas/CommentMention"
              },
              "type": "array"
            },
            "reactions": {
              "items": {
                "$ref": "#/components/schemas/ReactionSummary"
              },
              "type": "array"
            },
            "text": {
              "type": "string"
            },
            "tokenId": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "text",
            "createdAt",
            "authorName",
            "authorColor"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "elementId": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "resolved": {
        "type": "boolean"
      },
      "tabId": {
        "type": "string"
      },
      "tabName": {
        "type": "string"
      }
    },
    "required": [
      "tabId",
      "tabName",
      "elementId",
      "ref",
      "label",
      "resolved",
      "comments"
    ],
    "type": "object"
  },
  "SiteComponent": {
    "additionalProperties": false,
    "description": "A part saved to reuse on many pages (Save as Component), changed in one place.",
    "properties": {
      "concept": {
        "$ref": "#/components/schemas/SiteConcept",
        "description": "A Concept Graphic's rows (section-library.md \"Concept graphics\"): every use draws and edits these."
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/SectionKind"
      },
      "name": {
        "type": "string"
      },
      "root": {
        "$ref": "#/components/schemas/SiteNode"
      },
      "variant": {
        "description": "The Section Library variant it was saved from, which a placed use takes (a Concept Graphic's graphic).",
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "kind",
      "root"
    ],
    "type": "object"
  },
  "SiteConcept": {
    "additionalProperties": false,
    "description": "A Concept Graphic section's rows: what its graphic draws, kept across Swap Layout.",
    "properties": {
      "label": {
        "description": "The centre's words: a Cycle's middle, a Hub's hub.",
        "type": "string"
      },
      "rows": {
        "items": {
          "$ref": "#/components/schemas/ConceptRow"
        },
        "type": "array"
      }
    },
    "required": [
      "rows"
    ],
    "type": "object"
  },
  "SiteContentInput": {
    "additionalProperties": false,
    "description": "A section's words and pictures by role (the Section Library's content).",
    "properties": {
      "body": {
        "type": "string"
      },
      "brand": {
        "type": "string"
      },
      "buttons": {
        "items": {
          "$ref": "#/components/schemas/SiteButtonInput"
        },
        "type": "array"
      },
      "eyebrow": {
        "type": "string"
      },
      "fields": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "meta": {
              "type": "string"
            },
            "title": {
              "type": "string"
            }
          },
          "type": "object"
        },
        "type": "array"
      },
      "heading": {
        "type": "string"
      },
      "image": {
        "$ref": "#/components/schemas/SitePictureInput"
      },
      "items": {
        "items": {
          "$ref": "#/components/schemas/SiteItemInput"
        },
        "type": "array"
      },
      "note": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "SiteDesign": {
    "enum": [
      "soft-mesh",
      "aurora",
      "duotone-sweep",
      "radial-glow",
      "sunset-bands",
      "grid",
      "dots",
      "isometric",
      "hexagons",
      "triangles",
      "concentric-rings",
      "diagonal-stripes",
      "moire",
      "blobs",
      "blob-echo",
      "lava-lamp",
      "waves",
      "topographic",
      "ribbons",
      "marbled",
      "paper-grain",
      "noise",
      "linen",
      "risograph",
      "riso-overprint",
      "riso-fade",
      "riso-lines",
      "halftone",
      "blueprint",
      "terrazzo",
      "glass-panels",
      "spotlight",
      "bokeh",
      "soft-shadows",
      "brutalist-blocks",
      "memphis",
      "swiss-grid",
      "split-fields",
      "type-watermark",
      "bauhaus",
      "brush-strokes",
      "sunburst",
      "circuit",
      "starfield",
      "constellations",
      "data-grid",
      "scanlines"
    ],
    "type": "string"
  },
  "SiteFill": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "angle": {
            "type": "number"
          },
          "from": {
            "$ref": "#/components/schemas/ColourRef"
          },
          "kind": {
            "const": "gradient",
            "type": "string"
          },
          "moving": {
            "type": "boolean"
          },
          "to": {
            "$ref": "#/components/schemas/ColourRef"
          }
        },
        "required": [
          "kind",
          "from",
          "to"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "design": {
            "$ref": "#/components/schemas/SiteDesign"
          },
          "intensity": {
            "description": "How strongly it shows, 0.1 to 1; absent, the design's own default.",
            "type": "number"
          },
          "kind": {
            "const": "design",
            "type": "string"
          },
          "moving": {
            "description": "Its layers move (a design that animates only).",
            "type": "boolean"
          },
          "variant": {
            "description": "One of the design's own styles (its catalogue `variants`); absent, its first.",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "design"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "ground": {
            "$ref": "#/components/schemas/ColourRef"
          },
          "ink": {
            "$ref": "#/components/schemas/ColourRef"
          },
          "kind": {
            "const": "pattern",
            "type": "string"
          },
          "pattern": {
            "$ref": "#/components/schemas/SitePattern"
          }
        },
        "required": [
          "kind",
          "pattern"
        ],
        "type": "object"
      }
    ]
  },
  "SiteItem": {
    "additionalProperties": false,
    "properties": {
      "communityState": {
        "enum": [
          "listed",
          "hidden",
          null
        ],
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "opensIn": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/EditorMode"
          },
          {
            "type": "null"
          }
        ]
      },
      "ownerColor": {
        "type": [
          "string",
          "null"
        ]
      },
      "ownerId": {
        "type": "string"
      },
      "ownerName": {
        "type": [
          "string",
          "null"
        ]
      },
      "savedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "shareable": {
        "type": "boolean"
      },
      "source": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/SiteSource"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabKind": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CreationTabKind"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabs": {
        "items": {
          "$ref": "#/components/schemas/TabSummary"
        },
        "type": "array"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "createdAt",
      "folderId",
      "id",
      "name",
      "opensIn",
      "ownerColor",
      "ownerId",
      "ownerName",
      "savedAt",
      "shareCode",
      "shareable",
      "source",
      "tabKind",
      "tabs",
      "teamId"
    ],
    "type": "object"
  },
  "SiteItemGroupInput": {
    "description": "Which of a section's lists: its items (the default), a contact form's fields, or its own paragraphs or buttons.",
    "enum": [
      "items",
      "fields",
      "paragraphs",
      "buttons"
    ],
    "type": "string"
  },
  "SiteItemInput": {
    "additionalProperties": false,
    "properties": {
      "button": {
        "$ref": "#/components/schemas/SiteButtonInput"
      },
      "icon": {
        "type": "string"
      },
      "image": {
        "$ref": "#/components/schemas/SitePictureInput"
      },
      "meta": {
        "type": "string"
      },
      "points": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "text": {
        "type": "string"
      },
      "title": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "SiteItemRef": {
    "description": "An item in a section's list (a plan, a question; section-library.md \"Items\"): its node id, the id of a node inside it, its place among its group's (1 first), or `@new` the item this call added last.",
    "type": [
      "string",
      "number"
    ]
  },
  "SiteLink": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "page",
            "type": "string"
          },
          "pageId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "pageId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "url",
            "type": "string"
          },
          "url": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "url"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "email": {
            "type": "string"
          },
          "kind": {
            "const": "email",
            "type": "string"
          }
        },
        "required": [
          "kind",
          "email"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "kind": {
            "const": "section",
            "type": "string"
          },
          "sectionId": {
            "type": "string"
          }
        },
        "required": [
          "kind",
          "sectionId"
        ],
        "type": "object"
      }
    ],
    "description": "Where a button or link goes."
  },
  "SiteNode": {
    "additionalProperties": false,
    "description": "One node of a section's tree. Its `props` are its Desktop values; `overrides` hold what differs at Tablet and Phone, cascading Desktop -> Tablet -> Phone (./breakpoints.ts).",
    "properties": {
      "children": {
        "items": {
          "$ref": "#/components/schemas/SiteNode"
        },
        "type": "array"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "description": "A name for the Layers list and the Design panel's heading (`Heading`, `Bake Card`); absent uses the type's.",
        "type": "string"
      },
      "overrides": {
        "$ref": "#/components/schemas/NodeOverrides"
      },
      "props": {
        "$ref": "#/components/schemas/NodeProps"
      },
      "type": {
        "$ref": "#/components/schemas/NodeType"
      }
    },
    "required": [
      "id",
      "type",
      "props"
    ],
    "type": "object"
  },
  "SitePage": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "nav": {
        "const": false,
        "description": "Left out of the header's navigation. Absent shows it there.",
        "type": "boolean"
      },
      "route": {
        "description": "Its path: `/` (the home page), `/menu`, `/journal/[slug]` (one page per connected item). ./routes.ts checks it.",
        "type": "string"
      },
      "seo": {
        "$ref": "#/components/schemas/SiteSeo"
      },
      "title": {
        "description": "Its title: the Pages panel's label, the nav link and the browser tab.",
        "type": "string"
      }
    },
    "required": [
      "id",
      "route",
      "title"
    ],
    "type": "object"
  },
  "SitePageLine": {
    "additionalProperties": false,
    "description": "A page as an answer lists it.",
    "properties": {
      "home": {
        "const": true,
        "type": "boolean"
      },
      "id": {
        "type": "string"
      },
      "place": {
        "type": "number"
      },
      "route": {
        "type": "string"
      },
      "sections": {
        "type": "number"
      },
      "title": {
        "type": "string"
      }
    },
    "required": [
      "place",
      "id",
      "route",
      "title",
      "sections"
    ],
    "type": "object"
  },
  "SitePageRef": {
    "description": "A page: its id, route (`/menu`), place (1 first) or title; `@new` the page this call added last.",
    "type": [
      "string",
      "number"
    ]
  },
  "SitePattern": {
    "$ref": "#/components/schemas/PagePattern"
  },
  "SitePictureInput": {
    "additionalProperties": false,
    "properties": {
      "alt": {
        "type": "string"
      },
      "src": {
        "type": "string"
      }
    },
    "type": "object"
  },
  "SiteSection": {
    "additionalProperties": false,
    "properties": {
      "componentId": {
        "description": "A saved component this section shows (`SiteComponent.id`): editing it edits every page's.",
        "type": "string"
      },
      "concept": {
        "$ref": "#/components/schemas/SiteConcept",
        "description": "A Concept Graphic section's rows, which its graphic draws after its tree (section-library.md \"Concept graphics\"); absent draws its graphic's sample."
      },
      "id": {
        "type": "string"
      },
      "kind": {
        "$ref": "#/components/schemas/SectionKind"
      },
      "pageId": {
        "description": "The page it is on (`SitePage.id`), or SITE_HEADER / SITE_FOOTER for the site-wide header and footer.",
        "type": "string"
      },
      "root": {
        "$ref": "#/components/schemas/SiteNode",
        "description": "Its tree, whose root is a `section` node. For a component's instance this is ignored: the component's is drawn."
      },
      "sendTo": {
        "$ref": "#/components/schemas/ContactSendTo",
        "description": "Where a Contact section's form sends its answers on the published site (docs/specs/030-site/section-library.md \"Contact\", \"Where the answers go\"); absent is the site owner's account email."
      },
      "source": {
        "$ref": "#/components/schemas/SectionSource",
        "description": "A connected section's link (a connected kind: `articles`, `docs`, `form`, `design`, `diagram`, `cards`, `deck`, `infographic`)."
      },
      "variant": {
        "description": "The Section Library variant it came from (`hero.split`), which Swap Layout moves on from.",
        "type": "string"
      }
    },
    "required": [
      "id",
      "pageId",
      "kind",
      "root"
    ],
    "type": "object"
  },
  "SiteSectionInput": {
    "additionalProperties": false,
    "properties": {
      "content": {
        "$ref": "#/components/schemas/SiteContentInput"
      },
      "variant": {
        "type": "string"
      }
    },
    "required": [
      "variant"
    ],
    "type": "object"
  },
  "SiteSectionRef": {
    "description": "A section: its id, `header` or `footer`; `@new` the section this call added last.",
    "type": "string"
  },
  "SiteSeo": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "description": "The meta description and social card text; absent uses the site's.",
        "type": "string"
      },
      "image": {
        "description": "The social card picture's address; absent uses the site's.",
        "type": "string"
      },
      "noIndex": {
        "const": true,
        "description": "Kept out of search engines and the sitemap.",
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "SiteSettings": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "description": "The default meta description and social card.",
        "type": "string"
      },
      "favicon": {
        "description": "The tab icon's address; absent draws the name's first letter in the accent.",
        "type": "string"
      },
      "language": {
        "description": "The published site's language (BCP 47), `en-GB` by default.",
        "type": "string"
      },
      "name": {
        "description": "The site's name: the header's wordmark default and the browser tab's suffix.",
        "type": "string"
      },
      "socialImage": {
        "type": "string"
      },
      "startedFrom": {
        "additionalProperties": false,
        "description": "The livedesign design the site was made from (Started From).",
        "properties": {
          "designId": {
            "type": "string"
          },
          "name": {
            "type": "string"
          }
        },
        "required": [
          "designId",
          "name"
        ],
        "type": "object"
      },
      "template": {
        "description": "The template it was made from (a label for the Explorer and telemetry).",
        "type": "string"
      }
    },
    "required": [
      "name"
    ],
    "type": "object"
  },
  "SiteSource": {
    "enum": [
      "mcp",
      "cli"
    ],
    "type": "string"
  },
  "SiteStats": {
    "additionalProperties": false,
    "properties": {
      "bytes": {
        "type": "number"
      },
      "comments": {
        "type": "number"
      },
      "elements": {
        "type": "number"
      },
      "mode": {
        "$ref": "#/components/schemas/EditorMode"
      }
    },
    "required": [
      "mode",
      "elements",
      "comments",
      "bytes"
    ],
    "type": "object"
  },
  "SiteSummary": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "empty": {
        "type": "boolean"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "opensIn": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/EditorMode"
          },
          {
            "type": "null"
          }
        ]
      },
      "ownerId": {
        "type": "string"
      },
      "savedAt": {
        "type": "number"
      },
      "shareCode": {
        "type": [
          "string",
          "null"
        ]
      },
      "shareable": {
        "type": "boolean"
      },
      "source": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/SiteSource"
          },
          {
            "type": "null"
          }
        ]
      },
      "stats": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/SiteStats"
          },
          {
            "type": "null"
          }
        ]
      },
      "tabKind": {
        "anyOf": [
          {
            "$ref": "#/components/schemas/CreationTabKind"
          },
          {
            "type": "null"
          }
        ]
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "createdAt",
      "empty",
      "folderId",
      "id",
      "name",
      "opensIn",
      "ownerId",
      "savedAt",
      "shareCode",
      "shareable",
      "source",
      "stats",
      "tabKind",
      "teamId"
    ],
    "type": "object"
  },
  "SiteTheme": {
    "additionalProperties": false,
    "properties": {
      "dark": {
        "$ref": "#/components/schemas/ThemePalette",
        "description": "The dark palette, when the theme has its own (a preset's dark pair, or one chosen by hand); absent derives one from `palette` (darkPalette in ./theme.ts)."
      },
      "darkMode": {
        "$ref": "#/components/schemas/DarkMode",
        "description": "Dark Mode for Visitors; absent is off."
      },
      "locks": {
        "description": "The palette roles Shuffle and Remix keep.",
        "items": {
          "$ref": "#/components/schemas/PaletteRole"
        },
        "type": "array"
      },
      "motion": {
        "$ref": "#/components/schemas/ThemeMotion"
      },
      "palette": {
        "$ref": "#/components/schemas/ThemePalette",
        "description": "`#rrggbb` per role."
      },
      "preset": {
        "description": "The preset this theme was last applied from or shuffled near (a label, not a link: the theme is a copy).",
        "type": "string"
      },
      "shape": {
        "$ref": "#/components/schemas/ThemeShape"
      },
      "transition": {
        "$ref": "#/components/schemas/PageTransition",
        "description": "Page Transitions; absent is none."
      },
      "transitionSpeed": {
        "$ref": "#/components/schemas/TransitionSpeed",
        "description": "The page transition's speed; absent is standard."
      },
      "type": {
        "$ref": "#/components/schemas/ThemeType"
      }
    },
    "required": [
      "type",
      "palette",
      "shape",
      "motion"
    ],
    "type": "object"
  },
  "SpaceToken": {
    "enum": [
      "none",
      "2xs",
      "xs",
      "sm",
      "md",
      "lg",
      "xl",
      "2xl",
      "3xl",
      "4xl"
    ],
    "type": "string"
  },
  "StackAlign": {
    "enum": [
      "start",
      "center",
      "end"
    ],
    "type": "string"
  },
  "StackDirection": {
    "enum": [
      "row",
      "column",
      "grid"
    ],
    "type": "string"
  },
  "StatItem": {
    "additionalProperties": false,
    "properties": {
      "caption": {
        "type": "string"
      },
      "value": {
        "type": "string"
      }
    },
    "required": [
      "value",
      "caption"
    ],
    "type": "object"
  },
  "StickyAnimation": {
    "enum": [
      "flutter",
      "sway",
      "peel",
      "lift",
      "wiggle",
      "drop",
      "slap",
      "pulse",
      "glow",
      "highlight"
    ],
    "type": "string"
  },
  "StickyElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "addedBy": {
        "type": "string"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "fixedSize": {
        "type": "boolean"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "sticky",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "Tab": {
    "additionalProperties": false,
    "properties": {
      "backgroundAnimationSpeed": {
        "type": "number"
      },
      "backgroundColor": {
        "type": "string"
      },
      "backgroundOpacity": {
        "type": "number"
      },
      "backgroundPattern": {
        "$ref": "#/components/schemas/BackgroundPattern"
      },
      "backgroundPatternScale": {
        "type": "number"
      },
      "customColours": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "id": {
        "$ref": "#/components/schemas/TabId"
      },
      "keepElementColours": {
        "type": "boolean"
      },
      "kind": {
        "$ref": "#/components/schemas/TabKind"
      },
      "layers": {
        "items": {
          "$ref": "#/components/schemas/Layer"
        },
        "type": "array"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "newPageBackground": {
        "$ref": "#/components/schemas/PageBackground"
      },
      "opensIn": {
        "$ref": "#/components/schemas/EditorMode"
      },
      "pageOrientation": {
        "$ref": "#/components/schemas/PageOrientation"
      },
      "pages": {
        "items": {
          "$ref": "#/components/schemas/Page"
        },
        "type": "array"
      },
      "patternColor": {
        "type": "string"
      },
      "site": {
        "$ref": "#/components/schemas/Site"
      },
      "tagColours": {
        "items": {
          "$ref": "#/components/schemas/TagColour"
        },
        "type": "array"
      },
      "targetName": {
        "type": "string"
      },
      "templateChosen": {
        "type": "boolean"
      },
      "theme": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "name",
      "elements"
    ],
    "type": "object"
  },
  "TabConnectionApp": {
    "enum": [
      "livediagram",
      "liveplanner",
      "livedocuments",
      "livedesign",
      "livehuddle",
      "liveknowledge",
      "livesites"
    ],
    "type": "string"
  },
  "TabConnectionWire": {
    "additionalProperties": false,
    "properties": {
      "app": {
        "$ref": "#/components/schemas/TabConnectionApp"
      },
      "id": {
        "type": "string"
      },
      "itemId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "app",
      "itemId"
    ],
    "type": "object"
  },
  "TabId": {
    "type": "string"
  },
  "TabKind": {
    "const": "diagram",
    "type": "string"
  },
  "TabRecord": {
    "additionalProperties": false,
    "properties": {
      "backgroundAnimationSpeed": {
        "type": "number"
      },
      "backgroundColor": {
        "type": "string"
      },
      "backgroundOpacity": {
        "type": "number"
      },
      "backgroundPattern": {
        "$ref": "#/components/schemas/BackgroundPattern"
      },
      "backgroundPatternScale": {
        "type": "number"
      },
      "connection": {
        "$ref": "#/components/schemas/TabConnectionWire"
      },
      "customColours": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "defaultTextSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "elements": {
        "items": {
          "$ref": "#/components/schemas/Element"
        },
        "type": "array"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "id": {
        "$ref": "#/components/schemas/TabId"
      },
      "keepElementColours": {
        "type": "boolean"
      },
      "kind": {
        "$ref": "#/components/schemas/TabKind"
      },
      "layers": {
        "items": {
          "$ref": "#/components/schemas/Layer"
        },
        "type": "array"
      },
      "locked": {
        "type": "boolean"
      },
      "name": {
        "type": "string"
      },
      "newPageBackground": {
        "$ref": "#/components/schemas/PageBackground"
      },
      "opensIn": {
        "$ref": "#/components/schemas/EditorMode"
      },
      "orderIndex": {
        "type": "number"
      },
      "pageOrientation": {
        "$ref": "#/components/schemas/PageOrientation"
      },
      "pages": {
        "items": {
          "$ref": "#/components/schemas/Page"
        },
        "type": "array"
      },
      "patternColor": {
        "type": "string"
      },
      "rev": {
        "type": "number"
      },
      "site": {
        "$ref": "#/components/schemas/Site"
      },
      "siteId": {
        "type": "string"
      },
      "tagColours": {
        "items": {
          "$ref": "#/components/schemas/TagColour"
        },
        "type": "array"
      },
      "targetName": {
        "type": "string"
      },
      "templateChosen": {
        "type": "boolean"
      },
      "theme": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "elements",
      "id",
      "name",
      "orderIndex",
      "rev",
      "siteId",
      "updatedAt"
    ],
    "type": "object"
  },
  "TabSummary": {
    "additionalProperties": false,
    "properties": {
      "connection": {
        "$ref": "#/components/schemas/TabConnectionWire"
      },
      "folder": {
        "type": "string"
      },
      "folderColor": {
        "type": "string"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "orderIndex": {
        "type": "number"
      },
      "outOfScope": {
        "const": true,
        "type": "boolean"
      },
      "siteId": {
        "type": "string"
      },
      "targetName": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "siteId",
      "name",
      "orderIndex",
      "updatedAt"
    ],
    "type": "object"
  },
  "TableAnimation": {
    "enum": [
      "rows",
      "columns",
      "cells",
      "scan",
      "sweep",
      "header",
      "pulse",
      "glow"
    ],
    "type": "string"
  },
  "TableCellStyle": {
    "additionalProperties": false,
    "properties": {
      "alignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "bg": {
        "type": "string"
      },
      "bold": {
        "type": "boolean"
      },
      "italic": {
        "type": "boolean"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "textColor": {
        "type": "string"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "underline": {
        "type": "boolean"
      }
    },
    "type": "object"
  },
  "TableElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "cellStyles": {
        "items": {
          "items": {
            "anyOf": [
              {
                "$ref": "#/components/schemas/TableCellStyle"
              },
              {
                "type": "null"
              }
            ]
          },
          "type": "array"
        },
        "type": "array"
      },
      "cells": {
        "items": {
          "items": {
            "type": "string"
          },
          "type": "array"
        },
        "type": "array"
      },
      "chartSheetSource": {
        "$ref": "#/components/schemas/ChartSheetSource"
      },
      "colWidths": {
        "items": {
          "type": [
            "number",
            "null"
          ]
        },
        "type": "array"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "headerColumn": {
        "type": "boolean"
      },
      "headerFill": {
        "type": "string"
      },
      "headerRow": {
        "type": "boolean"
      },
      "headerTextColor": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "rowHeights": {
        "items": {
          "type": [
            "number",
            "null"
          ]
        },
        "type": "array"
      },
      "strokeColor": {
        "type": "string"
      },
      "strokeStyle": {
        "$ref": "#/components/schemas/BorderStyle"
      },
      "strokeWidth": {
        "$ref": "#/components/schemas/BorderStroke"
      },
      "tablePreset": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "table",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      },
      "zebra": {
        "type": "boolean"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height",
      "cells"
    ],
    "type": "object"
  },
  "TagColour": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": "string"
      },
      "tag": {
        "type": "string"
      }
    },
    "required": [
      "tag",
      "color"
    ],
    "type": "object"
  },
  "Team": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "organisation": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "organisation",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamInvite": {
    "additionalProperties": false,
    "properties": {
      "invitedAt": {
        "type": "number"
      },
      "invitedByName": {
        "type": [
          "string",
          "null"
        ]
      },
      "memberCount": {
        "type": "number"
      },
      "memberId": {
        "type": "string"
      },
      "role": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "team": {
        "$ref": "#/components/schemas/Team"
      }
    },
    "required": [
      "memberId",
      "team",
      "memberCount",
      "invitedAt",
      "role",
      "invitedByName"
    ],
    "type": "object"
  },
  "TeamListItem": {
    "additionalProperties": false,
    "properties": {
      "createdAt": {
        "type": "number"
      },
      "id": {
        "type": "string"
      },
      "memberCount": {
        "type": "number"
      },
      "myRole": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "name": {
        "type": "string"
      },
      "organisation": {
        "type": [
          "string",
          "null"
        ]
      },
      "updatedAt": {
        "type": "number"
      }
    },
    "required": [
      "createdAt",
      "id",
      "memberCount",
      "myRole",
      "name",
      "organisation",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamMember": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": [
          "string",
          "null"
        ]
      },
      "createdAt": {
        "type": "number"
      },
      "email": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "invitedByName": {
        "type": [
          "string",
          "null"
        ]
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "role": {
        "$ref": "#/components/schemas/TeamRole"
      },
      "sentAt": {
        "type": [
          "number",
          "null"
        ]
      },
      "status": {
        "$ref": "#/components/schemas/TeamMemberStatus"
      },
      "teamId": {
        "type": "string"
      },
      "updatedAt": {
        "type": "number"
      },
      "userId": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "teamId",
      "userId",
      "email",
      "role",
      "status",
      "name",
      "createdAt",
      "updatedAt"
    ],
    "type": "object"
  },
  "TeamMemberStatus": {
    "enum": [
      "invited",
      "joined",
      "declined",
      "expired"
    ],
    "type": "string"
  },
  "TeamRole": {
    "enum": [
      "admin",
      "member"
    ],
    "type": "string"
  },
  "TemplateCatalogueResponse": {
    "additionalProperties": false,
    "properties": {
      "categories": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "description": {
              "type": "string"
            },
            "id": {
              "type": "string"
            },
            "label": {
              "type": "string"
            }
          },
          "required": [
            "id",
            "label",
            "description"
          ],
          "type": "object"
        },
        "type": "array"
      },
      "templates": {
        "items": {
          "additionalProperties": false,
          "properties": {
            "category": {
              "type": "string"
            },
            "description": {
              "type": "string"
            },
            "kind": {
              "type": "string"
            },
            "title": {
              "type": "string"
            }
          },
          "required": [
            "kind",
            "title",
            "description",
            "category"
          ],
          "type": "object"
        },
        "type": "array"
      }
    },
    "required": [
      "categories",
      "templates"
    ],
    "type": "object"
  },
  "TextAlignX": {
    "enum": [
      "left",
      "center",
      "right"
    ],
    "type": "string"
  },
  "TextAlignY": {
    "enum": [
      "top",
      "middle",
      "bottom"
    ],
    "type": "string"
  },
  "TextAnimation": {
    "enum": [
      "typewriter",
      "words",
      "cascade",
      "focus",
      "scramble",
      "highlighter",
      "underline",
      "wave",
      "shine",
      "flicker",
      "rainbow",
      "glow",
      "bounce",
      "float"
    ],
    "type": "string"
  },
  "TextElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "addedBy": {
        "type": "string"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "fillColor": {
        "type": "string"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "font": {
        "type": "string"
      },
      "fontWeight": {
        "enum": [
          400,
          500,
          700
        ],
        "type": "number"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "letterSpacing": {
        "type": "number"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "penTextColour": {
        "$ref": "#/components/schemas/PenColourName"
      },
      "richText": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "rotation": {
        "type": "number"
      },
      "sizing": {
        "$ref": "#/components/schemas/TextSizing"
      },
      "strokeColor": {
        "type": "string"
      },
      "templateNote": {
        "const": true,
        "type": "boolean"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textAnimation": {
        "$ref": "#/components/schemas/TextAnimation"
      },
      "textAnimationRepeat": {
        "type": "boolean"
      },
      "textAnimationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "textArc": {
        "type": "number"
      },
      "textBold": {
        "type": "boolean"
      },
      "textCase": {
        "enum": [
          "upper",
          "lower"
        ],
        "type": "string"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textScale": {
        "type": "number"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textSwatch": {
        "$ref": "#/components/schemas/QuickSwatchSlot"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "text",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "TextRun": {
    "additionalProperties": false,
    "properties": {
      "bold": {
        "type": "boolean"
      },
      "color": {
        "type": "string"
      },
      "gradient": {
        "type": "string"
      },
      "heading": {
        "$ref": "#/components/schemas/RunHeading"
      },
      "highlight": {
        "type": "string"
      },
      "italic": {
        "type": "boolean"
      },
      "link": {
        "type": "string"
      },
      "muted": {
        "type": "boolean"
      },
      "size": {
        "$ref": "#/components/schemas/RunSize"
      },
      "strikethrough": {
        "type": "boolean"
      },
      "text": {
        "type": "string"
      },
      "underline": {
        "type": "boolean"
      }
    },
    "required": [
      "text"
    ],
    "type": "object"
  },
  "TextSize": {
    "anyOf": [
      {
        "$ref": "#/components/schemas/TextSizePreset"
      },
      {
        "type": "number"
      }
    ]
  },
  "TextSizePreset": {
    "enum": [
      "scale",
      "sm",
      "md",
      "lg"
    ],
    "type": "string"
  },
  "TextSizing": {
    "enum": [
      "fit",
      "wrap"
    ],
    "type": "string"
  },
  "TextStyleId": {
    "enum": [
      "display",
      "h1",
      "h2",
      "h3",
      "lead",
      "body",
      "small",
      "eyebrow"
    ],
    "type": "string"
  },
  "ThemeMotion": {
    "enum": [
      "none",
      "calm",
      "lively",
      "snappy"
    ],
    "type": "string"
  },
  "ThemePalette": {
    "additionalProperties": false,
    "properties": {
      "accent": {
        "type": "string"
      },
      "accent-ink": {
        "type": "string"
      },
      "background": {
        "type": "string"
      },
      "muted": {
        "type": "string"
      },
      "surface": {
        "type": "string"
      },
      "text": {
        "type": "string"
      }
    },
    "required": [
      "background",
      "surface",
      "text",
      "muted",
      "accent",
      "accent-ink"
    ],
    "type": "object"
  },
  "ThemeShape": {
    "enum": [
      "square",
      "soft",
      "round"
    ],
    "type": "string"
  },
  "ThemeType": {
    "additionalProperties": false,
    "properties": {
      "baseSize": {
        "description": "The body size at Desktop, px (15 to 20).",
        "type": "number"
      },
      "body": {
        "type": "string"
      },
      "heading": {
        "description": "Heading and body faces: ids from SITE_FONTS (./fonts.ts).",
        "type": "string"
      },
      "headingTracking": {
        "description": "Heading letter spacing, in em (-0.06 to 0.1).",
        "type": "number"
      },
      "headingUpper": {
        "const": true,
        "description": "Headings in capitals.",
        "type": "boolean"
      },
      "headingWeight": {
        "description": "Heading weight, 400 to 800.",
        "type": "number"
      },
      "scale": {
        "description": "The contrast scale: how far each text style steps up from the body (1.125 to 1.75).",
        "type": "number"
      }
    },
    "required": [
      "heading",
      "body",
      "headingWeight",
      "headingTracking",
      "scale",
      "baseSize"
    ],
    "type": "object"
  },
  "TransitionSpeed": {
    "enum": [
      "quick",
      "standard",
      "slow"
    ],
    "type": "string"
  },
  "TrashReason": {
    "enum": [
      "deleted",
      "empty"
    ],
    "type": "string"
  },
  "TrashedSite": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": "string"
      },
      "purgeAt": {
        "type": "number"
      },
      "reason": {
        "$ref": "#/components/schemas/TrashReason"
      },
      "teamId": {
        "type": [
          "string",
          "null"
        ]
      },
      "teamName": {
        "type": [
          "string",
          "null"
        ]
      },
      "trashedAt": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "name",
      "teamId",
      "teamName",
      "trashedAt",
      "purgeAt",
      "reason"
    ],
    "type": "object"
  },
  "UnfurlResult": {
    "additionalProperties": false,
    "properties": {
      "description": {
        "type": "string"
      },
      "favicon": {
        "type": "string"
      },
      "image": {
        "type": "string"
      },
      "siteName": {
        "type": "string"
      },
      "title": {
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url"
    ],
    "type": "object"
  },
  "VideoElement": {
    "additionalProperties": false,
    "properties": {
      "action": {
        "$ref": "#/components/schemas/ElementAction"
      },
      "animation": {
        "$ref": "#/components/schemas/ElementAnimation"
      },
      "animationRepeat": {
        "type": "boolean"
      },
      "animationSpeed": {
        "$ref": "#/components/schemas/AnimationSpeed"
      },
      "aspectLocked": {
        "type": "boolean"
      },
      "commentThread": {
        "$ref": "#/components/schemas/CommentThread"
      },
      "componentMember": {
        "$ref": "#/components/schemas/ComponentMember"
      },
      "embedProvider": {
        "$ref": "#/components/schemas/EmbedProvider"
      },
      "fillColor": {
        "type": "string"
      },
      "font": {
        "type": "string"
      },
      "headerFill": {
        "type": "string"
      },
      "height": {
        "type": "number"
      },
      "id": {
        "$ref": "#/components/schemas/ElementId"
      },
      "label": {
        "type": "string"
      },
      "layerId": {
        "type": "string"
      },
      "link": {
        "$ref": "#/components/schemas/ElementLink"
      },
      "liveItem": {
        "$ref": "#/components/schemas/LiveItem"
      },
      "liveName": {
        "type": "string"
      },
      "livePoster": {
        "type": "string"
      },
      "liveTab": {
        "$ref": "#/components/schemas/LiveTab"
      },
      "liveTabFixed": {
        "const": true,
        "type": "boolean"
      },
      "locked": {
        "type": "boolean"
      },
      "note": {
        "type": "string"
      },
      "noteRich": {
        "items": {
          "$ref": "#/components/schemas/TextRun"
        },
        "type": "array"
      },
      "opacity": {
        "type": "number"
      },
      "padding": {
        "$ref": "#/components/schemas/Padding"
      },
      "rotation": {
        "type": "number"
      },
      "shadow": {
        "$ref": "#/components/schemas/ElementShadow"
      },
      "strokeColor": {
        "type": "string"
      },
      "textAlignX": {
        "$ref": "#/components/schemas/TextAlignX"
      },
      "textAlignY": {
        "$ref": "#/components/schemas/TextAlignY"
      },
      "textBold": {
        "type": "boolean"
      },
      "textColor": {
        "type": "string"
      },
      "textItalic": {
        "type": "boolean"
      },
      "textSize": {
        "$ref": "#/components/schemas/TextSize"
      },
      "textStrikethrough": {
        "type": "boolean"
      },
      "textUnderline": {
        "type": "boolean"
      },
      "type": {
        "const": "video",
        "type": "string"
      },
      "width": {
        "type": "number"
      },
      "x": {
        "type": "number"
      },
      "y": {
        "type": "number"
      }
    },
    "required": [
      "id",
      "type",
      "x",
      "y",
      "width",
      "height"
    ],
    "type": "object"
  },
  "ViewAttributeJson": {
    "additionalProperties": false,
    "properties": {
      "key": {
        "type": "string"
      },
      "value": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "key",
      "value"
    ],
    "type": "object"
  },
  "ViewEdgeJson": {
    "additionalProperties": false,
    "properties": {
      "from": {
        "$ref": "#/components/schemas/ViewEnd"
      },
      "id": {
        "type": "string"
      },
      "label": {
        "type": [
          "string",
          "null"
        ]
      },
      "ref": {
        "type": "string"
      },
      "style": {
        "items": {
          "type": "string"
        },
        "type": "array"
      },
      "to": {
        "$ref": "#/components/schemas/ViewEnd"
      }
    },
    "required": [
      "ref",
      "id",
      "from",
      "to",
      "label",
      "style"
    ],
    "type": "object"
  },
  "ViewEnd": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "ref"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "arrow": {
            "type": "string"
          }
        },
        "required": [
          "arrow"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "free": {
            "additionalProperties": false,
            "properties": {
              "x": {
                "type": "number"
              },
              "y": {
                "type": "number"
              }
            },
            "required": [
              "x",
              "y"
            ],
            "type": "object"
          }
        },
        "required": [
          "free"
        ],
        "type": "object"
      }
    ]
  },
  "ViewHeader": {
    "additionalProperties": false,
    "properties": {
      "counts": {
        "additionalProperties": false,
        "properties": {
          "arrows": {
            "type": "number"
          },
          "boxes": {
            "type": "number"
          },
          "frames": {
            "type": "number"
          }
        },
        "required": [
          "boxes",
          "frames",
          "arrows"
        ],
        "type": "object"
      },
      "elements": {
        "type": "number"
      },
      "finish": {
        "$ref": "#/components/schemas/Finish"
      },
      "hidden": {
        "type": "number"
      },
      "pages": {
        "additionalProperties": false,
        "properties": {
          "kinds": {
            "additionalProperties": false,
            "properties": {
              "wireframe": {
                "type": "number"
              }
            },
            "type": "object"
          },
          "pages": {
            "type": "number"
          }
        },
        "required": [
          "pages",
          "kinds"
        ],
        "type": "object"
      },
      "rev": {
        "type": [
          "number",
          "null"
        ]
      },
      "tab": {
        "additionalProperties": false,
        "properties": {
          "id": {
            "type": "string"
          },
          "kind": {
            "$ref": "#/components/schemas/TabKind"
          },
          "name": {
            "type": "string"
          },
          "ref": {
            "type": "string"
          }
        },
        "required": [
          "id",
          "ref",
          "name",
          "kind"
        ],
        "type": "object"
      },
      "threads": {
        "additionalProperties": false,
        "properties": {
          "open": {
            "type": "number"
          },
          "total": {
            "type": "number"
          }
        },
        "required": [
          "open",
          "total"
        ],
        "type": "object"
      },
      "unknown": {
        "type": "number"
      },
      "view": {
        "$ref": "#/components/schemas/ViewName"
      }
    },
    "required": [
      "view",
      "tab",
      "elements",
      "counts",
      "hidden",
      "unknown",
      "threads",
      "rev"
    ],
    "type": "object"
  },
  "ViewName": {
    "enum": [
      "overview",
      "outline",
      "graph",
      "layout",
      "comments",
      "show",
      "find",
      "diff",
      "lint",
      "pages",
      "components"
    ],
    "type": "string"
  },
  "WireframeDeviceId": {
    "enum": [
      "iphone",
      "iphone-duo",
      "android",
      "ipad",
      "android-tablet",
      "laptop",
      "desktop",
      "browser",
      "watch"
    ],
    "type": "string"
  },
  "WireframeFrameLook": {
    "enum": [
      "theme",
      "dark",
      "light",
      "outline"
    ],
    "type": "string"
  },
  "WorkbenchPairing": {
    "additionalProperties": false,
    "properties": {
      "id": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "origin": {
        "type": "string"
      },
      "pairedAt": {
        "type": "number"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      },
      "tokenId": {
        "type": "string"
      }
    },
    "required": [
      "id",
      "tokenId",
      "origin",
      "name",
      "scope",
      "pairedAt"
    ],
    "type": "object"
  },
  "WorkbenchPairingRequestCreate": {
    "additionalProperties": false,
    "properties": {
      "name": {
        "type": "string"
      },
      "origin": {
        "type": "string"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      }
    },
    "required": [
      "origin"
    ],
    "type": "object"
  },
  "WorkbenchPairingRequestCreated": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "pairing": {
            "$ref": "#/components/schemas/WorkbenchPairing"
          },
          "status": {
            "const": "paired",
            "type": "string"
          }
        },
        "required": [
          "status",
          "pairing"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "code": {
            "type": "string"
          },
          "expiresAt": {
            "type": "number"
          },
          "interval": {
            "type": "number"
          },
          "pairingUrl": {
            "type": "string"
          },
          "status": {
            "const": "pending",
            "type": "string"
          }
        },
        "required": [
          "status",
          "pairingUrl",
          "code",
          "expiresAt",
          "interval"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchPairingRequestView": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      },
      "origin": {
        "type": "string"
      },
      "scope": {
        "$ref": "#/components/schemas/WorkbenchScope"
      },
      "status": {
        "$ref": "#/components/schemas/PairingRequestStatus"
      },
      "tokenName": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "origin",
      "name",
      "tokenName",
      "scope",
      "expiresAt",
      "status"
    ],
    "type": "object"
  },
  "WorkbenchPairingStatusResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "interval": {
        "type": "number"
      },
      "status": {
        "$ref": "#/components/schemas/PairingRequestStatus"
      }
    },
    "required": [
      "status",
      "expiresAt",
      "interval"
    ],
    "type": "object"
  },
  "WorkbenchPairingsResponse": {
    "additionalProperties": false,
    "properties": {
      "pairings": {
        "items": {
          "$ref": "#/components/schemas/WorkbenchPairing"
        },
        "type": "array"
      }
    },
    "required": [
      "pairings"
    ],
    "type": "object"
  },
  "WorkbenchPerson": {
    "additionalProperties": false,
    "properties": {
      "color": {
        "type": [
          "string",
          "null"
        ]
      },
      "id": {
        "type": "string"
      },
      "name": {
        "type": [
          "string",
          "null"
        ]
      }
    },
    "required": [
      "id",
      "name",
      "color"
    ],
    "type": "object"
  },
  "WorkbenchRole": {
    "$ref": "#/components/schemas/AccessLevel"
  },
  "WorkbenchScope": {
    "enum": [
      "site",
      "workspace"
    ],
    "type": "string"
  },
  "WorkbenchSessionRequest": {
    "additionalProperties": false,
    "properties": {
      "ticket": {
        "type": "string"
      }
    },
    "required": [
      "ticket"
    ],
    "type": "object"
  },
  "WorkbenchSessionResponse": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "expiresAt": {
            "type": "number"
          },
          "folderId": {
            "type": "null"
          },
          "origin": {
            "type": "string"
          },
          "person": {
            "$ref": "#/components/schemas/WorkbenchPerson"
          },
          "role": {
            "$ref": "#/components/schemas/WorkbenchRole"
          },
          "scope": {
            "const": "site",
            "type": "string"
          },
          "session": {
            "type": "string"
          },
          "siteId": {
            "type": "string"
          },
          "tabId": {
            "type": [
              "string",
              "null"
            ]
          }
        },
        "required": [
          "expiresAt",
          "folderId",
          "origin",
          "person",
          "role",
          "scope",
          "session",
          "siteId",
          "tabId"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "expiresAt": {
            "type": "number"
          },
          "folderId": {
            "type": [
              "string",
              "null"
            ]
          },
          "origin": {
            "type": "string"
          },
          "person": {
            "$ref": "#/components/schemas/WorkbenchPerson"
          },
          "role": {
            "$ref": "#/components/schemas/WorkbenchRole"
          },
          "scope": {
            "const": "workspace",
            "type": "string"
          },
          "session": {
            "type": "string"
          },
          "siteId": {
            "type": "null"
          },
          "tabId": {
            "type": "null"
          }
        },
        "required": [
          "expiresAt",
          "folderId",
          "origin",
          "person",
          "role",
          "scope",
          "session",
          "siteId",
          "tabId"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchTicketRequest": {
    "anyOf": [
      {
        "additionalProperties": false,
        "properties": {
          "origin": {
            "type": "string"
          },
          "scope": {
            "const": "site",
            "type": "string"
          },
          "siteId": {
            "type": "string"
          },
          "tabId": {
            "type": "string"
          }
        },
        "required": [
          "siteId",
          "origin"
        ],
        "type": "object"
      },
      {
        "additionalProperties": false,
        "properties": {
          "folderId": {
            "type": "string"
          },
          "origin": {
            "type": "string"
          },
          "scope": {
            "const": "workspace",
            "type": "string"
          }
        },
        "required": [
          "scope",
          "origin"
        ],
        "type": "object"
      }
    ]
  },
  "WorkbenchTicketResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "siteId": {
        "type": "string"
      },
      "tabId": {
        "type": [
          "string",
          "null"
        ]
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "siteId",
      "tabId",
      "expiresAt"
    ],
    "type": "object"
  },
  "WorkbenchWorkspaceTicketResponse": {
    "additionalProperties": false,
    "properties": {
      "expiresAt": {
        "type": "number"
      },
      "folderId": {
        "type": [
          "string",
          "null"
        ]
      },
      "scope": {
        "const": "workspace",
        "type": "string"
      },
      "url": {
        "type": "string"
      }
    },
    "required": [
      "url",
      "scope",
      "folderId",
      "expiresAt"
    ],
    "type": "object"
  }
};
