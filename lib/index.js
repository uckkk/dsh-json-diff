// dsh-json-diff — JSON 语义对比（DeepSeek Harness）。
// 深比较两个 JSON，返回新增/删除/变更的键路径。纯 Node。
import { defineTool } from "@deepseek-ai/dsh-tools";

const name = "JSON 对比";
const inject = ["tools"];

function diffJson(a, b, path = "", out = { added: [], removed: [], changed: [] }) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      const p = `${path}[${i}]`;
      if (i >= a.length) out.added.push(p);
      else if (i >= b.length) out.removed.push(p);
      else diffJson(a[i], b[i], p, out);
    }
    return out;
  }
  if (a !== null && b !== null && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const p = path ? `${path}.${k}` : k;
      if (!(k in a)) out.added.push(p);
      else if (!(k in b)) out.removed.push(p);
      else diffJson(a[k], b[k], p, out);
    }
    return out;
  }
  if (!Object.is(a, b)) out.changed.push(path || "(root)");
  return out;
}

async function apply(ctx, _config) {
  ctx.tools.register(defineTool({
    name: "diff_json",
    description:
      "深比较两个 JSON 对象/数组，返回新增、删除、变更的键路径（数组用 [i] 表示）。用于接口测试断言、配置对比、数据差异定位。`a` 传旧值，`b` 传新值。",
    parameters: {
      a: { type: "json", required: true, description: "旧 JSON。" },
      b: { type: "json", required: true, description: "新 JSON。" },
    },
    output: {
      schema: {
        type: "object", additionalProperties: false,
        properties: {
          added: { type: "array", required: true, items: { type: "string" } },
          removed: { type: "array", required: true, items: { type: "string" } },
          changed: { type: "array", required: true, items: { type: "string" } },
          same: { type: "boolean", required: true },
        },
      },
      render: (_args, value) => [{
        type: "text",
        text: value.same ? "两个 JSON 完全相同" : `差异：新增 ${value.added.length} / 删除 ${value.removed.length} / 变更 ${value.changed.length}\n新增: ${value.added.join(", ") || "无"}\n删除: ${value.removed.join(", ") || "无"}\n变更: ${value.changed.join(", ") || "无"}`,
      }],
    },
    execute: async (args) => {
      const r = diffJson(args.a, args.b);
      return { ...r, same: r.added.length === 0 && r.removed.length === 0 && r.changed.length === 0 };
    },
  }));
}

export { apply, inject, name };
