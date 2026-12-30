import test from "node:test";
import assert from "node:assert/strict";
import {
  NODE_CARD_BODY_HEIGHT,
  NODE_CARD_WIDTH,
  NODE_TITLE_HEIGHT,
  canOutputWire,
  canReceiveWire,
  getWireTargetIds,
  inferAutoWirePort,
  isWirePartner,
  nodeCardSize,
  nodeContentSignature,
  resolveWire,
  resolveWireEndpoints
} from "../vfx-studio/ui/src/utils/canvas-graph.js";
import {
  fitViewportToRect,
  insetCenter,
  resolveNodeAlignment,
  resizePosition,
  resizeShape,
  underpassWirePath,
  unionRects
} from "../vfx-studio/ui/src/utils/canvas-geometry.js";
import {
  PASTE_CASCADE_OFFSET,
  captureGraphFragment,
  collectInheritedWires,
  instantiateGraphFragment
} from "../vfx-studio/ui/src/utils/canvas-clipboard.js";
import { NODE_CARD_HEIGHT as LAYOUT_NODE_HEIGHT, computeDenseAutoLayout, estimateNodeHeight } from "../vfx-studio/ui/src/utils/node-layout.js";

const node = (id, type, data = {}) => ({ id, type, x: 0, y: 0, data });
const wire = (from, to, port) => ({ from, to, port });

test("wire ports are inferred from node types and MC shaders only connect in 3D", () => {
  assert.equal(inferAutoWirePort("palette", "ribbon"), "palette");
  assert.equal(inferAutoWirePort("palette", "element"), "palette");
  assert.equal(inferAutoWirePort("element", "trait"), "element");
  assert.equal(inferAutoWirePort("trait", "body"), "trait");
  assert.equal(inferAutoWirePort("texture", "composite"), "texture");
  assert.equal(inferAutoWirePort("mc_shader", "ribbon", "3d"), "shader");
  assert.equal(inferAutoWirePort("mc_shader", "ribbon", "2d"), null);
  assert.equal(inferAutoWirePort("palette", "trait"), null, "palettes do not feed traits");
  assert.equal(inferAutoWirePort("body", "ribbon"), null, "layers are not inputs");
  assert.equal(inferAutoWirePort("palette", "mc_postfx"), null, "post effects take no wires");
});

test("only providers expose outputs and only consumers expose inputs", () => {
  for (const type of ["palette", "element", "trait", "texture", "mc_shader"]) {
    assert.equal(canOutputWire(type), true, `${type} outputs`);
    assert.equal(canReceiveWire(type), type === "element" || type === "trait", `${type} input`);
  }
  for (const type of ["body", "ribbon", "emitter", "composite"]) {
    assert.equal(canOutputWire(type), false, `${type} has no output`);
    assert.equal(canReceiveWire(type), true, `${type} takes input`);
  }
  assert.equal(canOutputWire("mc_postfx"), false);
  assert.equal(canReceiveWire("mc_postfx"), false);
});

test("wire partners are resolved in the direction the wire is dragged", () => {
  assert.equal(isWirePartner("palette", false, "ribbon"), true);
  assert.equal(isWirePartner("palette", false, "trait"), false);
  // Dragging away from an input anchor looks for nodes that can feed it.
  assert.equal(isWirePartner("ribbon", true, "element"), true);
  assert.equal(isWirePartner("ribbon", true, "body"), false);
});

test("拖线仅高亮方向匹配的端点，排除重复连线并允许替换输入", () => {
  const graph = {
    nodes: [node("a", "palette"), node("b", "palette"), node("fire", "element"), node("rib", "ribbon")],
    wires: [wire("a", "fire", "palette")]
  };
  assert.deepEqual(getWireTargetIds(graph, "a", false), new Set(["rib"]));
  assert.deepEqual(getWireTargetIds(graph, "fire", true), new Set(["b"]));
  assert.deepEqual(getWireTargetIds(graph, "fire", false), new Set(["rib"]));
});

test("wire direction is normalised no matter which anchor the drag started from", () => {
  assert.deepEqual(resolveWireEndpoints({ source: "pal", sourceHandle: "out", target: "rib", targetHandle: "in" }), { fromId: "pal", toId: "rib" });
  assert.deepEqual(resolveWireEndpoints({ source: "rib", sourceHandle: "in", target: "pal", targetHandle: "out" }), { fromId: "pal", toId: "rib" });
  assert.equal(resolveWireEndpoints({ source: "rib", sourceHandle: "in", target: "bod", targetHandle: "in" }), null);
  assert.equal(resolveWireEndpoints({ source: "pal", sourceHandle: "out", target: "elem", targetHandle: "out" }), null);
});

test("a wire resolves when both nodes exist, the types match and it is not a duplicate", () => {
  const graph = { nodes: [node("pal", "palette"), node("rib", "ribbon"), node("bod", "body")], wires: [] };
  assert.deepEqual(resolveWire(graph, "pal", "rib"), { from: "pal", to: "rib", port: "palette", replaces: [] });
  assert.equal(resolveWire(graph, "rib", "pal"), null, "wires flow from providers to consumers");
  assert.equal(resolveWire(graph, "pal", "missing"), null);
  assert.equal(resolveWire(graph, "pal", "pal"), null);
  assert.equal(resolveWire(graph, "bod", "rib"), null);
  assert.equal(resolveWire({ nodes: graph.nodes, wires: [wire("pal", "rib", "palette")] }, "pal", "rib"), null, "duplicate wires are rejected");
});

test("single-slot ports report the wire a new connection replaces and multi-slot ports do not", () => {
  const nodes = [node("a", "palette"), node("b", "palette"), node("t1", "trait"), node("t2", "trait"), node("rib", "ribbon")];
  const wires = [wire("a", "rib", "palette"), wire("t1", "rib", "trait")];
  const graph = { nodes, wires };

  const palette = resolveWire(graph, "b", "rib");
  assert.equal(palette.port, "palette");
  assert.deepEqual(palette.replaces, [wire("a", "rib", "palette")], "a ribbon keeps one palette");

  const trait = resolveWire(graph, "t2", "rib");
  assert.equal(trait.port, "trait");
  assert.deepEqual(trait.replaces, [], "a ribbon keeps every trait");
});

test("node content signatures ignore canvas position and follow content", () => {
  const base = { id: "n1", type: "body", x: 10, y: 20, bypass: false, data: { assetId: "hit_burst" } };
  assert.equal(nodeContentSignature({ ...base, x: 999, y: -5 }), nodeContentSignature(base));
  assert.notEqual(nodeContentSignature({ ...base, bypass: true }), nodeContentSignature(base));
  assert.notEqual(nodeContentSignature({ ...base, data: { assetId: "black_hole" } }), nodeContentSignature(base));
});

test("a dragged node snaps to the nearest edge or center of its neighbours", () => {
  const dragged = { id: "d", x: 104, y: 300, width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT };
  const neighbour = { id: "n", x: 100, y: 100, width: NODE_CARD_WIDTH, height: NODE_CARD_BODY_HEIGHT };

  const leftEdge = resolveNodeAlignment(dragged, [neighbour]);
  assert.deepEqual(leftEdge.position, { x: 100, y: 300 });
  assert.deepEqual(leftEdge.guides, { vertical: 100, horizontal: undefined });

  // A neighbour twice as wide has its center where this node's center can rest, far from either edge.
  const wide = { ...neighbour, x: 2, width: NODE_CARD_WIDTH * 2 };
  const center = resolveNodeAlignment({ ...dragged, x: 101 }, [wide]);
  assert.deepEqual(center.position, { x: 100, y: 300 });
  assert.deepEqual(center.guides, { vertical: 2 + NODE_CARD_WIDTH, horizontal: undefined });

  const top = resolveNodeAlignment({ ...dragged, x: 800, y: 104 }, [neighbour]);
  assert.deepEqual(top.position, { x: 800, y: 100 });
  assert.deepEqual(top.guides, { vertical: undefined, horizontal: 100 });

  assert.equal(resolveNodeAlignment({ ...dragged, x: 800, y: 108 }, [neighbour]), null, "outside the snap distance nothing snaps");
  assert.equal(resolveNodeAlignment(dragged, [dragged]), null, "a node never snaps to itself");

  const nearest = resolveNodeAlignment({ ...dragged, x: 103 }, [{ ...neighbour, id: "a" }, { ...neighbour, id: "b", x: 105 }]);
  assert.equal(nearest.guides.vertical, 105, "the closest anchor wins");
});

test("unionRects returns the bounding rectangle or null for no input", () => {
  assert.equal(unionRects([]), null);
  assert.deepEqual(unionRects([{ x: 10, y: 20, width: 30, height: 40 }, { x: -5, y: 50, width: 10, height: 10 }]), { x: -5, y: 20, width: 45, height: 40 });
});

test("fitting a rectangle centers it in the area that floating panels leave free", () => {
  const rect = { x: 0, y: 0, width: 400, height: 200 };
  const plain = fitViewportToRect(rect, 800, 800, { padding: 0 });
  assert.deepEqual(plain, { x: 200, y: 300, zoom: 1 });

  const inset = { left: 100, top: 300, right: 20, bottom: 80 };
  const fitted = fitViewportToRect(rect, 800, 800, { padding: 0, inset });
  const center = insetCenter(inset, 800, 800);
  // 680 free pixels start at x = 100 and 420 free pixels start at y = 300.
  assert.deepEqual(center, { x: 440, y: 510 });
  assert.deepEqual(fitted, { x: center.x - 200 * fitted.zoom, y: center.y - 100 * fitted.zoom, zoom: fitted.zoom });
  // Every corner of the rectangle lands inside the free area.
  for (const [rx, ry] of [[0, 0], [400, 0], [0, 200], [400, 200]]) {
    const sx = fitted.x + rx * fitted.zoom;
    const sy = fitted.y + ry * fitted.zoom;
    assert.ok(sx >= inset.left && sx <= 800 - inset.right && sy >= inset.top && sy <= 800 - inset.bottom, `corner ${rx},${ry}`);
  }
});

test("fitting respects the zoom limits", () => {
  const huge = { x: 0, y: 0, width: 100000, height: 100000 };
  assert.equal(fitViewportToRect(huge, 800, 800).zoom, 0.2, "never zooms out past the canvas minimum");
  const tiny = { x: 0, y: 0, width: 10, height: 10 };
  assert.equal(fitViewportToRect(tiny, 800, 800).zoom, 1, "fitting never zooms in past 100%");
  assert.equal(fitViewportToRect(tiny, 800, 800, { maxZoom: 2 }).zoom, 2, "an explicit limit is honoured");
});

test("capturing a fragment keeps the selected nodes and only the wires between them", () => {
  const nodes = [node("a", "palette"), node("b", "ribbon"), node("c", "trait"), node("d", "body")];
  const wires = [wire("a", "b", "palette"), wire("c", "b", "trait"), wire("a", "d", "palette")];
  const fragment = captureGraphFragment(nodes, wires, ["b", "c"]);
  assert.deepEqual(fragment.nodes.map(n => n.id), ["b", "c"]);
  assert.deepEqual(fragment.wires, [{ from: "c", to: "b", port: "trait" }]);

  const single = captureGraphFragment(nodes, wires, ["b"]);
  assert.deepEqual(single.wires, [], "wires to unselected nodes are not part of the fragment");
});

test("instantiating a fragment mints fresh ids and rewires the copies", () => {
  let seq = 0;
  const makeId = prefix => `${prefix}_new_${++seq}`;
  const original = captureGraphFragment(
    [
      node("rib", "ribbon", { name: "Slash", frameStart: 5 }),
      node("comp", "composite", { children: [{ id: "kid", type: "body", data: {} }] })
    ],
    [wire("comp", "rib", "palette")],
    ["rib", "comp"]
  );
  const copy = instantiateGraphFragment(original, { makeId, anchor: { x: 500, y: 400 } });

  assert.equal(copy.nodes.length, 2);
  assert.equal(copy.wires.length, 1);
  assert.ok(copy.nodes.every(n => !["rib", "comp"].includes(n.id)), "copied nodes get new ids");
  assert.equal(copy.wires[0].from, copy.idMap.get("comp"));
  assert.equal(copy.wires[0].to, copy.idMap.get("rib"));
  assert.deepEqual(
    copy.nodes.map(n => [n.x, n.y]),
    [[500, 400], [500, 400]],
    "the group's top-left corner lands on the anchor"
  );
  const childId = copy.nodes.find(n => n.id === copy.idMap.get("comp")).data.children[0].id;
  assert.match(childId, /^body_new_\d+$/, "composite children get new ids too");
  assert.equal(original.nodes[0].data.name, "Slash", "the original fragment is left untouched");

  const cascade = instantiateGraphFragment({ nodes: [{ id: "x", type: "body", x: 10, y: 20, data: {} }], wires: [] }, { makeId });
  assert.deepEqual([cascade.nodes[0].x, cascade.nodes[0].y], [10 + PASTE_CASCADE_OFFSET, 20 + PASTE_CASCADE_OFFSET]);
});

test("copies inherit the wires that fed their originals, skipping wires inside the copied group", () => {
  const idMap = new Map([["rib", "rib2"], ["bod", "bod2"]]);
  const wires = [
    wire("pal", "rib", "palette"),
    wire("pal", "rib", "palette"),
    wire("rib", "bod", "palette"),
    wire("tr1", "bod", "trait")
  ];
  assert.deepEqual(collectInheritedWires(wires, idMap), [
    { from: "pal", to: "rib2", port: "palette" },
    { from: "tr1", to: "bod2", port: "trait" }
  ]);
});

test("the layout engine sizes nodes like the canvas renders them", () => {
  // A node on the canvas is the card body plus the title row floating above it.
  assert.equal(NODE_CARD_BODY_HEIGHT, 72);
  assert.equal(NODE_TITLE_HEIGHT, 20);
  assert.equal(LAYOUT_NODE_HEIGHT, NODE_TITLE_HEIGHT + NODE_CARD_BODY_HEIGHT);
  assert.equal(estimateNodeHeight({ type: "palette", data: {} }), LAYOUT_NODE_HEIGHT);
  assert.equal(NODE_CARD_WIDTH, 196);
});

test("形态预览在自动排列时为下一行和右侧节点保留空间", () => {
  const nodes = [node("a", "body"), node("b", "ribbon"), node("c", "mc_postfx")];
  const { positions } = computeDenseAutoLayout(nodes, [], { workspaceMode: "3d" });
  const { width, height } = nodeCardSize("body");
  assert.ok(width > NODE_CARD_WIDTH && height > NODE_CARD_BODY_HEIGHT);
  assert.ok(positions.get("b").y - positions.get("a").y >= height + NODE_TITLE_HEIGHT);
  assert.ok(positions.get("c").x - positions.get("a").x >= width);
});

test("a wire to a node on the left detours around both cards instead of crossing them", () => {
  const source = { x: 934, y: 406 };
  const target = { x: 538, y: 471 };
  const route = underpassWirePath(source, target);
  const numbers = route.path.match(/-?\d+(\.\d+)?/g).map(Number);

  // The route starts at the source anchor and ends at the target anchor.
  assert.deepEqual(numbers.slice(0, 2), [source.x, source.y]);
  assert.deepEqual(numbers.slice(-2), [target.x, target.y]);
  // Four rounded corners: out of the source, down, across and up into the target.
  assert.equal(route.path.split(" Q ").length, 5);

  // Every vertical lane lies outside the card it belongs to, and the horizontal run lies below both.
  const sourceLaneX = Math.max(...numbers.filter((_, index) => index % 2 === 0));
  const targetLaneX = Math.min(...numbers.filter((_, index) => index % 2 === 0));
  assert.ok(sourceLaneX > source.x, "source lane is right of the source card");
  assert.ok(targetLaneX < target.x, "target lane is left of the target card");
  assert.ok(route.labelY > Math.max(source.y, target.y) + 36, "horizontal run clears the lower card");
  assert.equal(route.labelX, (sourceLaneX + targetLaneX) / 2);

  // The same detour works when the source is the lower node and when the nodes are close together.
  const flipped = underpassWirePath({ x: 934, y: 471 }, { x: 538, y: 406 });
  assert.equal(flipped.labelY, 471 + 54);
  const close = underpassWirePath({ x: 560, y: 300 }, { x: 540, y: 300 });
  assert.ok(close.path.endsWith("L 540 300") && close.labelY > 336);
});

test("四角沿对角线等比缩放，拖动方向与选框尺寸共同决定倍率", () => {
  const start = { scaleX: 1, scaleY: 1 };
  for (const handle of ["nw", "ne", "sw", "se"]) {
    const dx = handle.includes("e") ? 50 : -50;
    const dy = handle.includes("s") ? 20 : -20;
    const scale = resizeShape(start, handle, 100, 40, dx, dy);
    assert.deepEqual(scale, { scaleX: 1.5, scaleY: 1.5 });
    assert.deepEqual(resizeShape(start, handle, 200, 80, dx * 2, dy * 2), scale);
  }
  const horizontal = resizeShape(start, "se", 100, 40, 20, 0);
  assert.equal(horizontal.scaleX, horizontal.scaleY);
});

test("只有边中点实际拉伸后角点才自由缩放，恢复等比后重新锁定", () => {
  const start = { scaleX: 1, scaleY: 1 };
  assert.equal(resizeShape(start, "e", 100, 80, 0, 20).freeResize, false);
  const wide = resizeShape(start, "w", 100, 80, -50, 20);
  assert.deepEqual(wide, { scaleX: 1.5, scaleY: 1, freeResize: true });
  const free = resizeShape(wide, "se", 150, 80, 0, 20);
  assert.deepEqual(free, { scaleX: 1.5, scaleY: 1.25, freeResize: true });
  const restored = resizeShape(free, "n", 150, 100, 20, -20);
  assert.deepEqual(restored, { scaleX: 1.5, scaleY: 1.5, freeResize: false });
  assert.deepEqual(resizeShape({ scaleX: 2, scaleY: 1 }, "se", 100, 80, 50, 40), { scaleX: 3, scaleY: 1.5 });
});

test("拖动右边时固定左边，缩放到上限后按实际倍率补偿偏移", () => {
  const start = { x: 8, y: 3, pivotX: 64, pivotY: 64, scaleX: 1, scaleY: 1, rotationDeg: 0 };
  const anchor = { x: 52, y: 40 };
  const scale = resizeShape(start, "e", 60, 40, -15, 0);
  assert.equal(scale.scaleX, 0.75);
  assert.deepEqual(resizePosition(start, scale, anchor), { x: 3, y: 3 });
  const max = resizeShape(start, "e", 60, 40, 300, 0);
  assert.deepEqual(resizePosition(start, max, anchor), { x: 68, y: 3 });
});
