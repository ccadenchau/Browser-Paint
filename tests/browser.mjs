import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "playwright";
import { createServer } from "vite";

const engine = process.env.BROWSER || "chromium";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "error",
});
await server.listen();
let browser;
try {
  const opts = process.env.BROWSER_PATH
    ? { executablePath: process.env.BROWSER_PATH }
    : process.env.CHANNEL
      ? { channel: process.env.CHANNEL }
      : {};
  browser = await { chromium, firefox, webkit }[engine].launch(opts);
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  page.setDefaultTimeout(4500);
  // Keep tests isolated from the user's real system clipboard.
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto(server.resolvedUrls.local[0]);
  await page.locator(".viewport").waitFor();
  const check = async (target = page) => {
    await target.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
  };
  await check();
  const core = await page.evaluate(async () => {
    const { Editor } = await import("/src/core/editor.ts");
    const {
      blank,
      readPixel,
      extent,
      contains,
      renderRegion,
      Patch,
      makeLayer,
    } = await import("/src/core/raster.ts");
    const { flood, combine, pathSelection, outline } =
      await import("/src/core/selection.ts");
    const { projectBlob, parseProject } = await import("/src/core/files.ts");
    const { processImage, filters, effects, effectGroups } =
      await import("/src/core/filters.ts");
    const { options, Stroke } = await import("/src/core/drawing.ts");
    let checks = 0;
    function eq(result, expected, message) {
      checks++;
      if (JSON.stringify(result) !== JSON.stringify(expected))
        throw Error(
          message +
            " " +
            JSON.stringify(result) +
            " != " +
            JSON.stringify(expected),
        );
    }
    const d = new Editor("test", blank(260, 4)),
      white = [255, 255, 255, 255],
      red = [255, 0, 0, 255],
      blue = [0, 0, 255, 255],
      clear = [0, 0, 0, 0];
    const at = (x, y = 0) => readPixel(d.active, x, y);
    eq(at(259), white, "white edge");
    d.select({ x: 255, y: 0, width: 3, height: 1 });
    d.fill(red);
    d.undo();
    eq(at(255), white, "undo");
    d.redo();
    eq(at(256), red, "redo");
    d.clear();
    eq(at(256), clear, "transparent");
    d.undo();
    d.duplicate();
    d.fill(blue);
    d.remove();
    eq(at(256), red, "duplicate isolation");
    d.resize(256, 4);
    d.resize(260, 4);
    eq(at(256), clear, "resize clipped edge");
    d.undo();
    d.undo();
    eq(at(256), red, "resize undo");
    d.transform("Rotate 90° clockwise");
    eq(at(3, 256), red, "rotate");
    d.undo();
    d.transform("Flip horizontal");
    eq(at(4), red, "flip");
    d.undo();
    d.transformSelection({ x: 1, y: 1, width: 6, height: 2 });
    eq(at(6, 2), red, "scaled");
    eq(at(255), clear, "moved source");
    d.undo();
    eq(d.state.selection.x, 255, "selection undo");
    d.crop();
    eq([d.state.width, d.state.height], [3, 1], "crop");
    d.undo();
    d.select(null);
    d.resize(520, 8, "nearest");
    eq(at(511), red, "resample");
    d.undo();
    const s = pathSelection(
      d.state,
      [
        { x: 1, y: 0 },
        { x: 5, y: 0 },
        { x: 5, y: 4 },
        { x: 1, y: 4 },
        { x: 1, y: 0 },
      ],
      "lasso",
    );
    eq(s, { x: 1, y: 0, width: 4, height: 4 }, "closed lasso");
    const NativePath2D = window.Path2D;
    window.Path2D = class {
      commands = [];
      moveTo() {
        this.commands.push("move");
      }
      lineTo() {
        this.commands.push("line");
      }
      closePath() {
        this.commands.push("close");
      }
      rect() {
        this.commands.push("rect");
      }
    };
    try {
      const traced = outline({
        x: 0,
        y: 0,
        width: 3,
        height: 3,
        bits: new Uint8Array([1, 1, 0, 0, 1, 1, 0, 0, 1]),
      });
      eq(
        traced.commands.filter((command) => command === "move").length,
        1,
        "lasso outline follows one contour",
      );
      eq(
        traced.commands.filter((command) => command === "close").length,
        1,
        "lasso outline closes the contour",
      );
    } finally {
      window.Path2D = NativePath2D;
    }
    const diff = combine(s, { x: 2, y: 0, width: 1, height: 3 }, "Subtract");
    eq(contains(diff, 2, 0), false, "subtract");
    d.select(diff);
    d.fill(blue);
    eq(at(2), white, "mask");
    eq(at(1), blue, "fill mask");
    d.select(null);
    d.fill(red, { x: 10, y: 0, width: 1, height: 4 });
    eq(
      flood(d.state, d.active, { x: 0, y: 0 }, 0, false).width,
      1,
      "contiguous wand",
    );
    eq(
      flood(d.state, d.active, { x: 0, y: 0 }, 0, true).width,
      260,
      "global wand",
    );
    const shades = new Editor("shades", blank(5, 1));
    shades.fill([220, 220, 220, 255], { x: 1, y: 0, width: 1, height: 1 });
    shades.fill(blue, { x: 2, y: 0, width: 1, height: 1 });
    shades.select(extent(shades.state));
    const refine = shades.selectWithWand({ x: 0, y: 0 }, true, "Subtract", 0);
    const selected = () =>
      [0, 1, 2, 3, 4].filter((x) => contains(shades.state.selection, x, 0));
    eq(selected(), [1, 2], "global wand subtracts disconnected whites");
    refine(20);
    eq(selected(), [2], "raising tolerance subtracts near whites too");
    refine(5);
    eq(
      selected(),
      [1, 2],
      "lowering tolerance restores the original selection's gray pixel",
    );
    shades.undo();
    eq(
      shades.state.selection,
      extent(shades.state),
      "one undo restores the original mask",
    );
    d.add();
    d.fill([0, 0, 0, 255]);
    d.setLayer(d.active.id, { opacity: 0.5, blend: "multiply" });
    const first = d.read(true).data[0];
    eq(Math.abs(first - 128) < 2, true, "opacity composite");
    const loaded = new Editor(
      "reopen",
      parseProject(await projectBlob(d.state).text()),
    );
    eq(loaded.active.blend, "multiply", "blend round trip");
    eq(loaded.read(true).data[0], first, "render round trip");
    loaded.merge();
    eq(loaded.state.layers.length, 1, "merge");
    eq(loaded.read().data[0], first, "merge appearance");
    loaded.undo();
    eq(loaded.state.layers.length, 2, "merge undo");
    const sheet = projectBlob(blank(1024, 600));
    eq(sheet.size < 1000, true, "compact white background");
    eq(
      readPixel(parseProject(await sheet.text()).layers[0], 1023, 599),
      white,
      "compact white edge",
    );
    const old = JSON.parse(await projectBlob(blank(2, 1, false)).text());
    old.backgroundColor = white;
    old.backgroundTransparency = {
      "0,0": btoa(String.fromCharCode(1) + "\0".repeat(65535)),
    };
    const legacy = parseProject(JSON.stringify(old));
    eq(readPixel(legacy.layers[0], 0, 0), clear, "legacy hole");
    eq(readPixel(legacy.layers[0], 1, 0), white, "legacy background");
    old.layers.push(old.layers[0]);
    let rejected = false;
    try {
      parseProject(JSON.stringify(old));
    } catch {
      rejected = true;
    }
    eq(rejected, true, "invalid duplicate id");
    const stage = new Editor("paste", blank(5, 5));
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    stage.paste(canvas, 0, 0, true, 8, 8);
    eq([stage.state.width, stage.state.layers.length], [8, 2], "expand paste");
    stage.undo();
    eq(
      [stage.state.width, stage.state.layers.length],
      [5, 1],
      "atomic paste undo",
    );
    const pencil = new Editor("stroke", blank(20, 4, false));
    const stroke = new Stroke(pencil, "pencil", { x: 0, y: 0 }, red, options());
    stroke.draw({ x: 19, y: 0 });
    pencil.apply(stroke.patch, "Pencil");
    for (let x = 0; x < 20; x++)
      eq(readPixel(pencil.active, x, 0), red, "continuous pencil");
    const stamp = new Stroke(
      pencil,
      "clone",
      { x: 5, y: 2 },
      blue,
      { ...options(), size: 1 },
      { x: 0, y: 0, layer: pencil.active },
    );
    pencil.apply(stamp.patch, "clone");
    eq(readPixel(pencil.active, 5, 2), red, "clone");
    for (const [mode, x, y] of [
      [0, 3, 2],
      [1, 3, 0],
      [2, 0, 2],
      [10, 6, 4],
    ]) {
      const image = new ImageData(7, 5);
      image.data.set(red);
      processImage(image, "Alignment", [mode]);
      eq(
        [...image.data.slice((y * 7 + x) * 4, (y * 7 + x) * 4 + 4)],
        red,
        "aligned " + mode,
      );
      eq(image.data[3], 0, "alignment clears original");
    }
    eq(
      Object.values(effectGroups).flat().sort(),
      Object.keys(effects).sort(),
      "every effect listed once",
    );
    for (const [kind, params] of Object.entries(filters)) {
      const img = pencil.read();
      const next = processImage(
        img,
        kind,
        params.map((p) => p[3]),
      );
      eq(next.data.length, 320, kind);
    }
    const shadow = new ImageData(5, 3);
    shadow.data.set(red, 4 * (5 + 2));
    processImage(shadow, "Drop shadow", [-1, 1, 0, 50]);
    eq(
      Array.from(shadow.data.slice(44, 48)),
      [0, 0, 0, 128],
      "transparent shadow with negative offset",
    );
    eq(Array.from(shadow.data.slice(28, 32)), red, "shadow keeps source");
    const maskedShadow = new ImageData(5, 3);
    maskedShadow.data.fill(255);
    const silhouette = new Uint8Array(15);
    silhouette[6] = 1;
    processImage(maskedShadow, "Drop shadow", [1, 0, 0, 100], silhouette);
    eq(
      Array.from(maskedShadow.data.slice(28, 36)),
      [0, 0, 0, 255, ...white],
      "mask casts outside its boundary only",
    );
    const patch = new Patch(makeLayer("Boundary"));
    const strip = { x: 255, y: 255, width: 2, height: 2 };
    patch.write(
      strip,
      new ImageData(
        new Uint8ClampedArray([...red, ...blue, ...white, ...red]),
        2,
        2,
      ),
      strip,
    );
    patch.write({ ...strip, width: 1 }, null);
    const layer = patch.finish();
    eq(layer.tiles.size, 2, "clearing a column removes both empty tiles");
    eq(
      Array.from(
        renderRegion([layer], {
          x: 256,
          y: 256,
          width: 1,
          height: 1,
        }).getImageData(0, 0, 1, 1).data,
      ),
      red,
      "small viewport finds a tile at an exact boundary",
    );
    const magenta = [255, 0, 255, 255];
    const row = new ImageData(
      new Uint8ClampedArray([...red, ...blue, ...clear, ...white, ...red]),
      5,
      1,
    );
    eq(
      Array.from(processImage(row, "Median blur", [1, 100]).data),
      [...magenta, ...magenta, ...clear, ...white, ...white],
      "sliding percentile clips edges and skips transparent neighbors",
    );
    function tone(kind, values, color) {
      const image = new ImageData(new Uint8ClampedArray([...color, 173]), 1, 1);
      return Array.from(processImage(image, kind, values).data);
    }
    eq(
      tone("Curves", [0, 0, 100, 200, 255, 255], [0, 50, 100]),
      [0, 100, 200, 173],
      "curve interpolation",
    );
    eq(
      tone("Levels", [10, 200, 100, 20, 230], [0, 105, 255]),
      [20, 125, 230, 173],
      "input and output clipping",
    );
    eq(
      tone("Red eye removal", [50, 100], [220, 40, 40]),
      [40, 40, 40, 173],
      "red eye correction",
    );
    eq(
      tone("Quantize / Dither", [2, 100], [60, 160, 255]),
      [0, 255, 255, 173],
      "quantization",
    );
    const gray = (n) => [n, n, n];
    eq(
      tone("Highlights and Shadows", [0, 80, 0], gray(45))[0] > 45,
      true,
      "lift shadows",
    );
    eq(
      tone("Highlights and Shadows", [-80, 0, 0], gray(210))[0] < 210,
      true,
      "recover highlights",
    );
    for (const kind of [
      "Curves",
      "Highlights and Shadows",
      "Hue / Saturation",
      "Brightness / Contrast",
      "Levels",
    ]) {
      const img = new ImageData(
        new Uint8ClampedArray([55, 66, 145, 255, 252, 22, 1, 127]),
        2,
        1,
      );
      const expected = Array.from(img.data);
      eq(
        Array.from(
          processImage(
            img,
            kind,
            filters[kind].map((p) => p[3]),
          ).data,
        ),
        expected,
        kind + " neutral",
      );
    }
    return checks;
  });
  console.log("Passed " + core + " raster and file checks");
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const selectMenu = async (name, option) => {
    await page.getByRole("button", { name, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  const menu = async (name, item) => {
    await page.locator("nav").getByText(name, { exact: true }).click();
    await page.getByRole("menuitem").filter({ hasText: item }).first().click();
  };
  const key = (k) => page.keyboard.press(k);
  const paper = async () => page.locator(".paper").boundingBox();
  const mouse = page.mouse;
  async function pt(x, y) {
    const b = await paper();
    return [b.x + (x * b.width) / 800, b.y + (y * b.height) / 600];
  }
  async function stroke(x, y, toX, toY, button = "left") {
    await mouse.move(...(await pt(x, y)));
    await mouse.down({ button });
    await mouse.move(...(await pt(toX, toY)), { steps: 5 });
    await mouse.up({ button });
    await check();
  }
  const pixel = async (x, y) => {
    await check();
    return page.evaluate(
      ([x, y]) => {
        const c = document.querySelector(".viewport"),
          r = c.getBoundingClientRect(),
          b = document.querySelector(".paper").getBoundingClientRect();
        return Array.from(
          c
            .getContext("2d")
            .getImageData(
              b.x - r.x + (x * b.width) / 800,
              b.y - r.y + (y * b.height) / 600,
              1,
              1,
            ).data,
        );
      },
      [x, y],
    );
  };
  async function download(keypress) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      keypress(),
    ]);
    return {
      buffer: await readFile(await file.path()),
      name: file.suggestedFilename(),
    };
  }
  const white = [255, 255, 255, 255],
    black = [25, 29, 38, 255],
    red = [255, 0, 0, 255];
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
    [850, 630],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height });
    await check();
    const p = await paper(),
      c = await page.locator(".viewport").boundingBox();
    assert.ok(
      Math.abs(c.x + c.width / 2 - p.x - p.width / 2) < 2 &&
        Math.abs(c.y + c.height / 2 - p.y - p.height / 2) < 2,
      "image must stay centered " + width,
    );
    assert.deepEqual(await pixel(256, 256), white, "tile seams");
  }
  for (const [unit, size] of [
    ["in", "8.33 × 6.25"],
    ["cm", "21.17 × 15.88"],
    ["mm", "211.67 × 158.75"],
    ["px", "800 × 600"],
  ]) {
    await selectMenu("Display units", unit);
    assert.ok((await page.locator(".status").textContent()).includes(size));
    await mouse.move(...(await pt(100, 100)));
    assert.ok(
      (await page.locator(".coords").textContent()).endsWith(" " + unit),
    );
  }
  await stroke(60, 100, 310, 100);
  assert.deepEqual(await pixel(160, 100), black);
  await key("Control+z");
  assert.deepEqual(await pixel(160, 100), white);
  await key("Control+Shift+z");
  assert.deepEqual(await pixel(160, 100), black);
  async function openShadow() {
    await menu("Effects", "Object");
    await page
      .getByRole("menuitem", { name: "Drop shadow", exact: true })
      .click();
    await page.locator("dialog .primary-action:enabled").waitFor();
  }
  await openShadow();
  assert.ok(
    (await pixel(160, 112))[0] < 255,
    "default stroke casts shadow on white",
  );
  await click("Cancel");
  assert.deepEqual(await pixel(160, 112), white);
  await menu("Adjustments", "Brightness / Contrast");
  await page.locator("dialog .primary-action:enabled").waitFor();
  const slider = await page
    .locator('dialog input[type="range"]')
    .first()
    .boundingBox();
  await mouse.move(slider.x + slider.width / 2, slider.y + slider.height / 2);
  await mouse.down();
  let changes = 0,
    last = black[0];
  for (let i = 1; i <= 18; i++) {
    await mouse.move(
      slider.x + slider.width * (0.5 + i / 40),
      slider.y + slider.height / 2,
    );
    const [v] = await pixel(160, 100);
    if (v > last) changes++;
    last = v;
  }
  await mouse.up();
  assert.ok(changes >= 2, "multiple previews during drag");
  await click("Cancel");
  assert.deepEqual(await pixel(160, 100), black);

  await menu("Adjustments", "Curves");
  const plot = page.locator(".curve-plot");
  await page.locator("dialog .primary-action:enabled").waitFor();
  const curveBox = await plot.boundingBox();
  await mouse.move(curveBox.x + 90, curveBox.y + 90);
  await mouse.down();
  await mouse.move(curveBox.x + 70, curveBox.y + 40, { steps: 4 });
  await mouse.up();
  assert.equal(await plot.locator("circle").count(), 3);
  assert.ok(
    Number(await plot.locator("circle").nth(1).getAttribute("cy")) < 65,
  );
  await mouse.click(curveBox.x + 70, curveBox.y + 40, { button: "right" });
  assert.equal(await plot.locator("circle").count(), 2);
  await click("Cancel");
  await menu("Adjustments", "Levels");
  await page.locator("dialog .primary-action:enabled").waitFor();
  const levelBox = await plot.boundingBox();
  await mouse.move(levelBox.x + 2, levelBox.y + 175);
  await mouse.down();
  await mouse.move(levelBox.x + 30, levelBox.y + 175, { steps: 3 });
  await mouse.up();
  assert.ok(
    Number(await page.getByLabel("Black point value").inputValue()) > 35,
  );
  await page.getByLabel("Output black value").fill("80");
  await page.locator("dialog .primary-action:enabled").waitFor();
  assert.equal((await pixel(160, 100))[0], 80);
  await click("Reset");
  await page.locator("dialog .primary-action:enabled").waitFor();
  assert.equal(await page.getByLabel("Black point value").inputValue(), "0");
  assert.deepEqual(await pixel(160, 100), black);
  await click("Cancel");
  await menu("Effects", "Distort");
  await page.getByRole("menuitem", { name: "Twist", exact: true }).click();
  await page.locator(".angle-pad").click({ position: { x: 44, y: 10 } });
  await page.locator(".position-pad").click({ position: { x: 22, y: 66 } });
  assert.ok(
    Math.abs(Number(await page.getByLabel("Angle value").inputValue()) + 90) <
      3,
  );
  assert.equal(await page.getByLabel("Center X (%) value").inputValue(), "25");
  assert.equal(await page.getByLabel("Center Y (%) value").inputValue(), "75");
  await click("Cancel");
  assert.deepEqual(await pixel(160, 100), black);
  await page.locator('.palette [title="#FF0000"]').click({ button: "right" });
  await stroke(60, 200, 310, 200, "right");
  assert.deepEqual(await pixel(160, 200), red, "right-drag");
  if (await page.evaluate(() => /Mac/.test(navigator.platform))) {
    await page.keyboard.down("Control");
    await stroke(60, 250, 310, 250);
    await page.keyboard.up("Control");
    assert.deepEqual(await pixel(160, 250), red, "Mac Control-drag");
    await key("Control+z");
  }
  await click("Eraser");
  await stroke(60, 300, 310, 300);
  assert.equal((await pixel(160, 300))[3], 0);
  await click("Clone Stamp");
  await page.keyboard.down("Alt");
  await mouse.click(...(await pt(100, 200)));
  await page.keyboard.up("Alt");
  await stroke(100, 400, 140, 400);
  assert.deepEqual(await pixel(120, 400), red);
  await click("Rectangle Select");
  await stroke(80, 70, 250, 120);
  await openShadow();
  await page.getByLabel("Radius value").fill("0");
  await page.getByLabel("Opacity value").fill("100");
  await click("Apply");
  assert.deepEqual(
    await pixel(150, 123),
    [0, 0, 0, 255],
    "selected area casts beyond its bounds",
  );
  assert.deepEqual(await pixel(150, 100), black);
  await key("Control+z");
  assert.deepEqual(await pixel(150, 123), white, "undo removes shadow");
  await menu("Adjustments", "Invert colors");
  await page.locator("dialog .primary-action:enabled").waitFor();
  assert.deepEqual(await pixel(150, 100), [230, 226, 217, 255]);
  await click("Cancel");
  assert.deepEqual(await pixel(150, 100), black, "cancel preview");
  await menu("Adjustments", "Invert colors");
  await click("Apply");
  assert.deepEqual(await pixel(150, 100), [230, 226, 217, 255]);
  assert.deepEqual(await pixel(300, 100), black);
  await key("Control+d");
  await click("Add layer");
  await click("Shapes");
  await page.getByRole("button", { name: "Shape", exact: true }).click();
  assert.equal(
    await page
      .locator('[role="listbox"][aria-label="Shape"] .shape-preview')
      .count(),
    29,
  );
  const shapeIconPositions = await page
    .locator('[role="listbox"][aria-label="Shape"] .shape-preview')
    .evaluateAll((icons) =>
      icons.map((icon) => icon.getBoundingClientRect().left),
    );
  assert.ok(
    shapeIconPositions.every((x) => Math.abs(x - shapeIconPositions[0]) < 1),
    "shape menu icons share a column",
  );
  await key("Escape");
  await selectMenu("Shape", "Rounded rectangle");
  const radius = page.getByRole("spinbutton", { name: "Radius" });
  await radius.click();
  await radius.pressSequentially("42");
  await radius.press("Enter");
  assert.equal(await radius.inputValue(), "42");
  await selectMenu("Shape", "Ellipse");
  assert.equal(
    await page
      .getByRole("button", { name: "Shape", exact: true })
      .locator(".shape-preview")
      .count(),
    1,
  );
  await selectMenu("Style", "Fill");
  await stroke(350, 200, 550, 360, "right");
  assert.deepEqual(await pixel(450, 280), red, "secondary shape fill");
  await key("Control+z");
  await stroke(350, 200, 550, 360);
  assert.deepEqual(await pixel(450, 280), black);
  await menu("Effects", "Object");
  await page.getByRole("menuitem", { name: "Alignment", exact: true }).click();
  await selectMenu("Position", "Center horizontally");
  await click("Apply");
  assert.deepEqual(await pixel(320, 280), black, "center layer horizontally");
  assert.deepEqual(await pixel(530, 280), white, "clear previous position");
  await key("Control+z");
  await page.getByRole("button", { name: "Blend mode" }).focus();
  await key("ArrowDown");
  await page.getByRole("listbox", { name: "Blend mode" }).waitFor();
  await key("Escape");
  assert.equal(
    await page.getByRole("listbox", { name: "Blend mode" }).count(),
    0,
  );
  await selectMenu("Blend mode", "Multiply");
  await click("Line / Curve");
  for (const side of ["Start", "End"]) {
    await page.getByRole("button", { name: side, exact: true }).click();
    assert.equal(
      await page.locator(".app-select-menu .endpoint-preview").count(),
      5,
    );
    await key("Escape");
  }
  await selectMenu("Type", "Curve");
  await stroke(400, 400, 600, 410, "right");
  await click("Finish");
  assert.deepEqual(await pixel(500, 405), red, "secondary curve");
  await key("Control+z");
  await stroke(400, 400, 600, 410);
  await click("Finish");
  assert.deepEqual(await pixel(500, 405), black);
  await click("Text");
  await mouse.click(...(await pt(400, 60)));
  await page.keyboard.type("BPaint");
  await key("Shift+Enter");
  await page.keyboard.type("test");
  await key("Enter");
  assert.equal(await page.locator("textarea").count(), 0);
  const saved = await download(() => key("Control+s"));
  assert.equal(JSON.parse(saved.buffer).layers.at(-1).blend, "multiply");
  assert.equal(await page.locator(".tab.active i").count(), 0);
  const png = await download(() => key("Control+Shift+s"));
  assert.equal(png.buffer.readUInt32BE(16), 800);
  const exported = await page.evaluate(async (b64) => {
    const c = document.createElement("canvas");
    c.width = 800;
    c.height = 600;
    const ctx = c.getContext("2d"),
      img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    ctx.drawImage(img, 0, 0);
    return [
      ctx.getImageData(160, 300, 1, 1).data[3],
      Array.from(ctx.getImageData(150, 200, 1, 1).data),
    ];
  }, png.buffer.toString("base64"));
  assert.deepEqual(exported, [0, red]);
  await page
    .locator("#image-file")
    .setInputFiles({ ...saved, mimeType: "application/json" });
  await page.waitForFunction(
    () => document.querySelectorAll(".tab").length === 2,
  );
  assert.deepEqual(await pixel(150, 200), red);
  await menu("Image", "Resize image");
  await page.locator("#resize-width").fill("400");
  await click("Resize");
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "400 × 300",
  );
  await key("Control+z");
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "800 × 600",
  );
  await key("Control+a");
  await key("Control+c");
  await key("Control+v");
  await page.locator(".finish").waitFor();
  await key("Escape");
  await menu("File", "New image");
  await page.locator("#new-width").fill("40");
  await page.locator("#new-height").fill("50");
  await click("Create image");
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "40 × 50",
  );
  await key("Control+v");
  await click("Fit to canvas");
  await click("Finish");
  await click("Export");
  await selectMenu("Format", "JPEG");
  const jpg = await download(() =>
    page.locator("dialog .primary-action").click(),
  );
  assert.equal(jpg.buffer.readUInt16BE(), 0xffd8);
  await page.locator(".doc-name").first().click();
  await key("Control+d");
  await click("Add layer");
  await click("Paint Bucket");
  await mouse.click(...(await pt(180, 220)));
  assert.deepEqual(await pixel(180, 220), black);
  await click("Color Picker");
  await mouse.click(...(await pt(180, 220)));
  assert.equal(await page.getByLabel("Hex color").inputValue(), "#191D26");
  await click("Magic Wand");
  await mouse.click(...(await pt(180, 220)));
  await check();
  assert.ok(
    (await page.locator(".status").textContent()).includes(
      "Selection 800 × 600 px",
    ),
  );
  await key("Control+d");
  await click("Gradient");
  await stroke(80, 100, 300, 100);
  assert.deepEqual(await pixel(600, 200), red);
  await click("Recolor");
  await stroke(420, 220, 530, 220);
  assert.deepEqual(await pixel(460, 220), black);
  await key("Control+z");
  assert.deepEqual(await pixel(460, 220), red);
  await click("Pencil");
  await stroke(420, 250, 510, 250);
  await click("Ellipse Select");
  await stroke(320, 200, 510, 360);
  await key("Delete");
  assert.equal((await pixel(460, 280))[0], black[0]);
  assert.deepEqual(await pixel(325, 205), red);
  await click("Move Selection");
  await stroke(420, 270, 500, 270);
  await click("Move Selected Pixels");
  await stroke(480, 270, 580, 270);
  await key("Control+d");
  await key("1");
  await check();
  await click("Lasso Select");
  await mouse.move(...(await pt(140, 140)));
  await mouse.down();
  for (const p of [
    [270, 140],
    [270, 270],
    [140, 270],
    [140, 140],
  ])
    await mouse.move(...(await pt(...p)));
  await mouse.up();
  await check();
  assert.match(
    await page.locator(".status").textContent(),
    /Selection 130 × 130/,
  );
  await key("Control+d");
  await click("Zoom");
  const start = await paper();
  await mouse.click(...(await pt(400, 300)));
  await check();
  assert.ok((await paper()).width > start.width);
  await click("Pan");
  const before = await paper();
  await stroke(320, 300, 400, 300);
  assert.ok((await paper()).x > before.x);
  await key("0");
  await check();
  await click("Duplicate layer");
  await click("Merge layer down");
  await page
    .locator('.layer-row.active button[title="Toggle visibility"]')
    .click();
  await click("Undo");
  await page.locator('.layer-row.active button[title="Rename layer"]').click();
  await page.locator("dialog input").fill("Top layer");
  await click("Save name");
  assert.equal(
    await page.locator(".layer-row.active .layer-name").textContent(),
    "Top layer",
  );
  await menu("Effects", "Blurs");
  await page
    .getByRole("menuitem", { name: "Gaussian blur", exact: true })
    .click();
  await click("Apply");
  await menu("Image", "Canvas size");
  await page.locator("dialog").waitFor({ state: "visible" });
  const sizeDialog = await page.locator("dialog").boundingBox();
  await mouse.move(sizeDialog.x + 6, sizeDialog.y + 75);
  await mouse.down();
  await mouse.move(sizeDialog.x + 96, sizeDialog.y + 75, { steps: 4 });
  await mouse.up();
  assert.ok(
    (await page.locator("dialog").boundingBox()).x > sizeDialog.x + 80,
    "drag canvas size by padding",
  );
  await page.locator("#resize-height").fill("800");
  await click("Resize");
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "800 × 800",
  );
  await page
    .locator(".history-list button")
    .filter({ hasText: "Gaussian blur" })
    .click();
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "800 × 600",
  );
  await page.locator(".tab").last().locator(".doc-name").click();
  await key("Control+v");
  await click("Expand canvas");
  await key("Escape");
  assert.equal(
    await page.locator(".tab.active small").textContent(),
    "40 × 50",
  );
  const features = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  await features.goto(server.resolvedUrls.local[0]);
  await features.locator(".viewport").waitFor();
  assert.equal(
    await features
      .locator('button[aria-label="Pixel grid"]')
      .getAttribute("aria-pressed"),
    "true",
  );
  await features.locator('.tool-button[aria-label="Gradient"]').hover();
  assert.equal(await features.getByRole("tooltip").textContent(), "Gradient");
  assert.equal(
    await features.locator(".panel-dock.bottom-left .color-panel").count(),
    1,
  );
  assert.equal(
    await features.locator(".panel-dock.top-right .history-panel").count(),
    1,
  );
  assert.equal(
    await features.locator(".panel-dock.bottom-right .layer-panel").count(),
    1,
  );
  await features.getByRole("button", { name: "Edit secondary color" }).click();
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#FFFFFF");
  await features.getByRole("button", { name: "Edit primary color" }).click();
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#191D26");
  await features
    .locator('.color-panel .palette button[title="#FF0000"]')
    .click();
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#FF0000");
  await features.getByLabel("Hex color").fill("#00ff00");
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#00ff00");
  const colorWheel = await features
    .locator(".color-panel .color-wheel")
    .boundingBox();
  await features.mouse.click(
    colorWheel.x + colorWheel.width / 2,
    colorWheel.y + 4,
  );
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#FF1111");
  await features.getByLabel("Hex color").fill("#191d26");
  await features.getByLabel("Hex color").blur();
  const panelTitle = features.locator(
    ".panel-dock.bottom-left .color-panel .panel-title",
  );
  const titleBox = await panelTitle.boundingBox();
  const canvasBox = await features.locator(".canvas-area").boundingBox();
  const panelBox = await features.locator(".color-panel").boundingBox();
  await features.mouse.move(titleBox.x + 40, titleBox.y + 15);
  await features.mouse.down();
  await features.mouse.move(canvasBox.x + 45, canvasBox.y + 45, { steps: 6 });
  const draggingBox = await features.locator(".color-panel").boundingBox();
  assert.ok(
    Math.abs(draggingBox.width - panelBox.width) < 2,
    "panel width stays fixed while dragging",
  );
  assert.ok(draggingBox.y < panelBox.y - 100, "panel follows the pointer");
  await features.mouse.up();
  assert.equal(
    await features.locator(".panel-dock.top-left .color-panel").count(),
    1,
  );
  assert.equal(
    await features
      .locator(".color-panel .panel-title")
      .getAttribute("aria-expanded"),
    "true",
  );
  // Keep one-pixel pencil samples aligned with the viewport across engines.
  await features.getByTitle("Actual size", { exact: true }).click();
  await check(features);
  const imageBox = await features.locator(".paper").boundingBox();
  const imagePoint = (x, y) => [
    imageBox.x + (x * imageBox.width) / 800,
    imageBox.y + (y * imageBox.height) / 600,
  ];
  const colorAt = async (x, y) =>
    features.evaluate(
      ([x, y]) => {
        const canvas = document.querySelector(".viewport"),
          paper = document.querySelector(".paper");
        const c = canvas.getBoundingClientRect(),
          p = paper.getBoundingClientRect();
        return Array.from(
          canvas
            .getContext("2d")
            .getImageData(
              p.x - c.x + (x * p.width) / 800,
              p.y - c.y + (y * p.height) / 600,
              1,
              1,
            ).data,
        );
      },
      [x, y],
    );
  await features.getByRole("button", { name: "Edit secondary color" }).click();
  await features
    .locator('.color-panel .palette button[title="#FF0000"]')
    .click();
  assert.equal(await features.getByLabel("Hex color").inputValue(), "#FF0000");
  await features.locator('.tool-button[aria-label="Paintbrush"]').click();
  const brushAt = async (x, button, color, description) => {
    await features.mouse.click(...imagePoint(x, 400), { button });
    await check(features);
    assert.deepEqual((await colorAt(x, 400)).slice(0, 3), color, description);
  };
  await brushAt(500, "left", [255, 0, 0], "selected secondary paints red");
  await brushAt(550, "right", [255, 0, 0], "right button paints secondary");
  await features.getByRole("button", { name: "Edit primary color" }).click();
  await brushAt(600, "left", [25, 29, 38], "selected primary paints primary");
  await brushAt(
    650,
    "right",
    [255, 0, 0],
    "right button still paints secondary",
  );
  for (let i = 0; i < 4; i++)
    await features.locator('button[aria-label="Undo"]').click();
  await features.getByRole("button", { name: "Edit secondary color" }).click();
  await features.getByLabel("Hex color").fill("#ffffff");
  await features.getByLabel("Hex color").blur();
  await features.getByRole("button", { name: "Edit primary color" }).click();
  await features.locator('.tool-button[aria-label="Gradient"]').click();
  await features.mouse.move(...imagePoint(200, 200));
  await features.mouse.down();
  await features.mouse.move(...imagePoint(300, 200), { steps: 5 });
  await features.mouse.up();
  await features.getByRole("button", { name: "Finish" }).waitFor();
  const beforeGradient = await colorAt(400, 220);
  await features.mouse.move(...imagePoint(300, 200));
  await features.mouse.down();
  await features.mouse.move(...imagePoint(200, 300), { steps: 5 });
  await features.mouse.up();
  await check(features);
  const afterGradient = await colorAt(400, 220);
  assert.ok(
    afterGradient[0] < beforeGradient[0] - 50,
    "moving a gradient dot updates the preview",
  );
  await features.getByRole("button", { name: "Finish" }).click();
  assert.equal(
    await features.getByRole("button", { name: "Finish" }).count(),
    0,
  );
  assert.equal(
    await features.locator(".brand-name").innerText(),
    "paint.net\n(browser)",
  );
  assert.equal(await features.locator(".menu > button svg").count(), 0);
  for (const heading of await features.locator(".menu > button").all()) {
    await heading.click();
    const missing = await features.getByRole("menuitem").evaluateAll((items) =>
      items
        .filter((item) => {
          const svg = item.querySelector(".menu-artwork");
          if (item.getAttribute("aria-haspopup") === "menu") return !!svg;
          if (!svg || svg.getBoundingClientRect().width !== 12) return true;
          const colors = new Set(
            [...svg.querySelectorAll("path,rect,circle")].flatMap((part) => [
              getComputedStyle(part).fill,
              getComputedStyle(part).stroke,
            ]),
          );
          colors.delete("none");
          return colors.size < 2;
        })
        .map((item) => item.innerText),
    );
    assert.deepEqual(
      missing,
      [],
      "each menu command has a small multicolor icon",
    );
    await features.keyboard.press("Escape");
  }
  await features.getByRole("button", { name: "File", exact: true }).click();
  await features.getByRole("button", { name: "Edit", exact: true }).hover();
  assert.equal(
    await features.getByRole("menuitem", { name: "Cut" }).count(),
    1,
  );
  const cutBox = await features
    .getByRole("menuitem", { name: "Cut" })
    .boundingBox();
  await features.mouse.move(
    cutBox.x + cutBox.width / 2,
    cutBox.y + cutBox.height / 2,
    { steps: 8 },
  );
  assert.equal(await features.locator(".dropdown").count(), 1);
  await features.mouse.move(620, 400);
  assert.equal(await features.locator(".dropdown").count(), 0);
  await features.getByRole("button", { name: "Effects", exact: true }).click();
  const icons = new Set();
  for (const group of await features
    .locator('.dropdown [aria-haspopup="menu"]')
    .all()) {
    await group.hover();
    for (const art of await features
      .locator(".effect-submenu .menu-artwork")
      .evaluateAll((nodes) => nodes.map((n) => n.innerHTML))) {
      assert.ok(art);
      icons.add(art);
    }
  }
  assert.equal(icons.size, 51);
  await features.getByRole("menuitem", { name: "Blurs" }).hover();
  await features
    .getByRole("menuitem", { name: "Gaussian blur", exact: true })
    .click();
  await features.locator("dialog").waitFor({ state: "visible" });
  await features.locator("dialog .primary-action:enabled").waitFor();
  assert.doesNotMatch(
    await features.locator("dialog").textContent(),
    /Active layer/,
  );
  const dialogBox = await features.locator("dialog").boundingBox();
  assert.ok(
    Math.abs(dialogBox.x + dialogBox.width / 2 - 640) < 3,
    "filter opens centered horizontally",
  );
  assert.ok(
    Math.abs(dialogBox.y + dialogBox.height / 2 - 360) < 3,
    "filter opens centered vertically",
  );
  await features.mouse.move(dialogBox.x + 80, dialogBox.y + 22);
  await features.mouse.down();
  await features.mouse.move(dialogBox.x + 130, dialogBox.y + 72, { steps: 4 });
  await features.mouse.up();
  const movedDialog = await features.locator("dialog").boundingBox();
  assert.ok(
    movedDialog.x > dialogBox.x + 35 && movedDialog.y > dialogBox.y + 35,
    "dialog title bar drags",
  );
  await features.getByRole("button", { name: "Close" }).click();
  await features.locator('button[aria-label="Undo"]').click();
  await features.locator('.tool-button[aria-label="Pencil"]').click();
  await features.mouse.move(...imagePoint(500, 400));
  await features.mouse.down();
  await features.mouse.move(...imagePoint(520, 400), { steps: 4 });
  await features.mouse.up();
  await features.locator('.tool-button[aria-label="Lasso Select"]').click();
  await features.mouse.move(...imagePoint(480, 380));
  await features.mouse.down();
  for (const p of [
    [540, 380],
    [540, 420],
    [480, 420],
    [480, 380],
  ])
    await features.mouse.move(...imagePoint(...p));
  await features.mouse.up();
  await features.mouse.move(...imagePoint(505, 400));
  await features.mouse.down();
  await features.mouse.move(...imagePoint(565, 450), { steps: 5 });
  await features.mouse.up();
  await check(features);
  assert.equal((await colorAt(510, 400))[3], 0, "lasso move clears the source");
  assert.deepEqual(
    (await colorAt(570, 450)).slice(0, 3),
    [25, 29, 38],
    "lasso moves selected pixels",
  );
  await features.keyboard.press("Control+d");
  await features.locator('.tool-button[aria-label="Magic Wand"]').click();
  await features.mouse.click(...imagePoint(510, 400));
  const selectionSize = () =>
    features
      .locator(".status")
      .getByText(/^Selection/)
      .textContent();
  const initialSize = await selectionSize();
  assert.notEqual(initialSize, "Selection 800 × 600 px");
  const historyCount = await features.locator(".history-list button").count();
  const tolerance = features.getByRole("slider", { name: "Tolerance" });
  await tolerance.press("End");
  assert.equal(await selectionSize(), "Selection 800 × 600 px");
  await features.getByLabel("Tolerance value").fill("0");
  assert.equal(
    await selectionSize(),
    initialSize,
    "typing tolerance shrinks the selection before blur",
  );
  await tolerance.press("End");
  assert.equal(
    await features.locator(".history-list button").count(),
    historyCount,
  );
  await features.keyboard.press("Control+z");
  assert.equal(
    await features
      .locator(".status")
      .getByText(/^Selection/)
      .count(),
    0,
  );
  await features.keyboard.press("Control+y");
  assert.equal(await selectionSize(), "Selection 800 × 600 px");
  await features.keyboard.press("Control+d");
  await tolerance.press("Home");
  assert.equal(
    await features
      .locator(".status")
      .getByText(/^Selection/)
      .count(),
    0,
    "deselect ends live refinement",
  );
  await features.close();
  assert.deepEqual(errors, []);
  console.log(engine + " editor workflows passed");
} finally {
  await browser?.close();
  await server.close();
}
