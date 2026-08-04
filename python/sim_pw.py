# 长期文明模拟验证：繁殖/建房/战争/性能 48 秒（放置于陆地、聚拢）
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # 项目根
# ES Modules 需经 HTTP 加载（file:// 下浏览器会因 CORS 拦截模块请求）
_httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE))
_httpd.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=_httpd.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % _httpd.server_address[1]
errors = []
results = []

# 模块 tab 工具栏：工具经「模块 tab → 上方面板」选择
TOOL_GROUP = dict(
    grass='地形', forest='地形', water='地形', deep='地形', sand='地形', stone='地形', snow='地形', lava='地形', dirt='地形',
    human='生物', elf='生物', dwarf='生物', orc='生物', sheep='生物', cow='生物', wolf='生物',
    rabbit='生物', fox='生物', bear='生物', elephant='生物', dragon='生物',
    meteor='灾害', lightning='灾害', tornado='灾害', earthquake='灾害', volcano='灾害', virus='灾害', fire='灾害', rain='灾害',
    heal='神术', erase='神术',
    save='存档', load='存档', new='存档',
)
def click_tool(page, id):
    # 主工具栏可见则直接点；否则展开所属模块的 ⋯ 再点面板里的工具
    vis = page.evaluate("""(id) => [...document.querySelectorAll('#tool-groups [data-tool="'+id+'"]')]
        .some(b => b.offsetParent !== null)""", id)
    if vis:
        page.click('#tool-groups [data-tool="%s"]' % id)
        return
    grp = TOOL_GROUP[id]
    page.click('#tool-groups .group:has(.gtitle:text-is("%s")) .group-more' % grp)
    page.wait_for_timeout(120)
    page.click('#tool-panel [data-tool="%s"]' % id)

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS" if cond else "FAIL") + "  " + name + (("  — " + str(detail)) if detail else ""))

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        headless=True,
    )
    page = browser.new_page(viewport={"width": 1280, "height": 760})
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("console", lambda m: errors.append("console." + m.type + ": " + m.text) if m.type == "error" else None)
    page.goto(URL)
    page.wait_for_timeout(1500)

    # 找到一块陆地（草地/森林）中心并换算成屏幕坐标
    land = page.evaluate("""() => {
        const S = window.__S, c = S.cam, dpr = cv.width / cv.clientWidth;
        const rect = cv.getBoundingClientRect();
        const w = S.w, lo = Math.floor(w * 0.2), hi = Math.floor(w * 0.8);
        let tx = -1, ty = -1;
        outer:
        for (let y = lo; y < hi; y += 8) for (let x = lo; x < hi; x += 8) {
            const t = S.tiles[y * w + x];
            if (t === 3 || t === 4) { tx = x; ty = y; break outer; }
        }
        if (tx < 0) return null;
        const wx = tx + 0.5, wy = ty + 0.5;
        return { x: (wx - c.x) * c.zoom + cv.clientWidth / 2 / dpr + rect.left,
                 y: (wy - c.y) * c.zoom + cv.clientHeight / 2 / dpr + rect.top,
                 tile: S.tiles[ty * w + tx] };
    }""")
    check("找到陆地放置点", land is not None and land["tile"] in (3, 4), json.dumps(land))
    if not land:
        sys.exit(1)
    lx, ly = land["x"], land["y"]

    # ---- 地形画笔测试：森林画在草地上 ----
    click_tool(page, 'forest')
    page.mouse.move(lx, ly); page.mouse.down(); page.mouse.up()
    page.wait_for_timeout(300)
    tile_after = page.evaluate("""([x, y]) => {
        const S = window.__S, c = S.cam, dpr = cv.width / cv.clientWidth;
        const rect = cv.getBoundingClientRect();
        const wx = ((x - rect.left) * dpr - cv.width / 2) / c.zoom + c.x;
        const wy = ((y - rect.top) * dpr - cv.height / 2) / c.zoom + c.y;
        return S.tiles[Math.round(wy) * S.w + Math.round(wx)]; }""", [lx, ly])
    check("地形画笔写入生效(森林tile=4)", tile_after == 4, "tile=" + str(tile_after))

    # ---- 分区放置文明（敌对种族分开） ----
    # 在陆地中心附近找多个点位：人类/精灵一区，兽人一区，动物一区
    spots = page.evaluate("""() => {
        const S = window.__S, c = S.cam, dpr = cv.width / cv.clientWidth;
        const rect = cv.getBoundingClientRect();
        const w = S.w, lo = Math.floor(w * 0.2), hi = Math.floor(w * 0.8);
        const toScreen = (wx, wy) => ({
            x: (wx - c.x) * c.zoom + cv.clientWidth / 2 / dpr + rect.left,
            y: (wy - c.y) * c.zoom + cv.clientHeight / 2 / dpr + rect.top });
        const found = [];
        outer:
        for (let y = lo; y < hi && found.length < 3; y += 20) for (let x = lo; x < hi; x += 20) {
            const t = S.tiles[y * w + x];
            if (t === 3 || t === 4) { found.push(toScreen(x + 0.5, y + 0.5)); if (found.length >= 3) break outer; }
        }
        return found;
    }""")
    check("找到 3 个陆地放置点", len(spots) >= 3, json.dumps(spots))
    if len(spots) < 3:
        sys.exit(1)

    def place(race, n, spot):
        click_tool(page, race)
        for i in range(n):
            page.mouse.move(spot["x"] + (i % 3) * 5, spot["y"] + (i // 3) * 5)
            page.mouse.down(); page.mouse.up()
            page.wait_for_timeout(340)  # 超过放置限速 160ms，确保每个都出生

    place("human", 8, spots[0])
    place("elf", 4, spots[1])
    place("orc", 4, spots[2])
    place("sheep", 3, spots[0])
    place("cow", 2, spots[0])
    place("wolf", 2, spots[2])
    page.evaluate("""() => { window.__S.speed = 4; }""")

    samples = []
    for i in range(8):
        page.wait_for_timeout(6000)
        s = page.evaluate("""() => {
            const S = window.__S;
            const c = {};
            for (const e of S.entities) if (e.type === 'creature') c[e.race] = (c[e.race]||0)+1;
            return { t: Math.round(S.time), fps: S.fps,
                     pop: S.entities.filter(e=>e.type==='creature').length,
                     corpse: S.entities.filter(e=>e.type==='corpse').length,
                     villages: S.villages.length,
                     buildings: S.buildings.length,
                     byRace: c };
        }""")
        samples.append(s)
        print("t=%3d 人口=%3d 尸体=%2d 村庄=%d 建筑=%d 各族=%s fps=%d" % (
            s["t"], s["pop"], s["corpse"], s["villages"], s["buildings"], json.dumps(s["byRace"]), s["fps"]))
    last = samples[-1]

    check("模拟 180+ tick 运行", last["t"] > 180, "time=" + str(last["t"]))
    check("人口持续 >0", last["pop"] > 0, "pop=" + str(last["pop"]))
    check("村庄与建筑存在", last["villages"] >= 1 and last["buildings"] >= 1,
          "villages=%d buildings=%d" % (last["villages"], last["buildings"]))
    humans = [s["byRace"].get("human", 0) for s in samples]
    check("人类种群真实增长", max(humans) > samples[0]["byRace"].get("human", 0),
          "human: %s" % json.dumps(humans))
    check("总人口出现过增长", max(s["pop"] for s in samples) > samples[0]["pop"],
          "pop: %s" % json.dumps([s["pop"] for s in samples]))
    check("帧率稳定 (>15)", all(s["fps"] > 15 for s in samples), "min fps=%d" % min(s["fps"] for s in samples))

    page.evaluate("""() => { window.__S.speed = 8; }""")
    page.wait_for_timeout(4000)
    page.screenshot(path=os.path.join(BASE, "shots/3_civilization.png"))

    real = [e for e in errors if "favicon" not in e and "status of 404" not in e]
    check("长跑无 JS 错误", len(real) == 0, " | ".join(real) if real else "none")

    browser.close()

fails = sum(1 for _, ok in results if not ok)
print("\n===== 汇总 =====")
print("%d/%d 项通过, %d 项失败" % (len(results) - fails, len(results), fails))
sys.exit(1 if fails else 0)
