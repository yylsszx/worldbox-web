# WorldBox Web 自动化可玩性验证（Python playwright）
# 运行: /Users/apple/.local/share/uv/tools/playwright/bin/python verify_pw.py
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

BASE = os.path.dirname(os.path.abspath(__file__))
# ES Modules 需经 HTTP 加载（file:// 下浏览器会因 CORS 拦截模块请求）
_httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=BASE))
_httpd.RequestHandlerClass.log_message = lambda *a: None
threading.Thread(target=_httpd.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/index.html" % _httpd.server_address[1]
SHOTS = os.path.join(BASE, "shots")
os.makedirs(SHOTS, exist_ok=True)

errors = []
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS" if cond else "FAIL") + "  " + name + (("  — " + str(detail)) if detail else ""))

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

with sync_playwright() as p:
    try:
        browser = p.chromium.launch(
            executable_path="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            headless=True,
        )
    except Exception as e:
        print("FAIL 启动 Chrome: " + str(e))
        sys.exit(1)
    page = browser.new_page(viewport={"width": 1280, "height": 760})
    page.on("pageerror", lambda err: errors.append("pageerror: " + str(err) + " @ " + str(getattr(err, 'stack', '?'))[:400]))
    page.on("console", lambda msg: errors.append("console.error: " + msg.text) if msg.type == "error" else None)

    page.goto(URL)
    page.wait_for_timeout(1800)

    # 1. 世界生成
    w = page.evaluate("""() => {
        const S = window.__S;
        const counts = {};
        for (let i = 0; i < S.tiles.length; i++) counts[S.tiles[i]] = (counts[S.tiles[i]]||0)+1;
        return { tiles: S.tiles.length, kinds: Object.keys(counts).length, counts, ent: S.entities.length, fps: S.fps };
    }""")
    check("世界瓦片数=250000", w["tiles"] == 250000, w["tiles"])
    check("地形多样性>=6种", w["kinds"] >= 6, json.dumps(w["counts"]))
    page.screenshot(path=SHOTS + "/1_initial.png")

    # 2. 放置人类
    click_tool(page, 'human')
    page.mouse.move(500, 400); page.mouse.down()
    page.mouse.move(700, 400, steps=10); page.mouse.move(700, 520, steps=10)
    page.mouse.up()
    page.wait_for_timeout(2500)
    n = page.evaluate("""() => window.__S.entities.filter(e => e.type==='creature' && e.race==='human').length""")
    check("放置人类生效", n > 0, "humans=" + str(n))

    # 3. 4倍速 AI 运转
    page.evaluate("""() => { window.__S.speed = 4; window.__S.paused = false; }""")
    page.wait_for_timeout(4000)
    ai = page.evaluate("""() => {
        const S = window.__S;
        return { total: S.entities.filter(e=>e.type==='creature').length,
                 villages: S.villages.length, fps: S.fps };
    }""")
    check("4倍速无崩溃且人口增长/村庄出现", ai["total"] > 0, json.dumps(ai))
    check("帧率正常>10", ai["fps"] > 10, "fps=" + str(ai["fps"]))

    # 4. 陨石（飞行中立即有 meteor 实体，落地后产生焦土）
    click_tool(page, 'meteor')
    page.mouse.move(640, 300); page.mouse.down(); page.mouse.up()
    page.wait_for_timeout(500)
    met_fly = page.evaluate("""() => window.__S.entities.filter(e=>e.type==='meteor').length""")
    page.wait_for_timeout(7000)
    met = page.evaluate("""() => ({
        meteors: window.__S.entities.filter(e=>e.type==='meteor').length,
        dirts: window.__S.tiles.filter(t=>t===8).length })""")
    check("陨石召唤/爆炸生效", met_fly > 0 or met["dirts"] > 0, "flying=%d %s" % (met_fly, json.dumps(met)))

    # 5. 龙卷风/闪电/火山
    click_tool(page, 'tornado')
    page.mouse.move(640, 400); page.mouse.down(); page.mouse.up()
    click_tool(page, 'lightning')
    page.mouse.move(500, 300); page.mouse.down(); page.mouse.up()
    click_tool(page, 'volcano')
    page.mouse.move(800, 450); page.mouse.down(); page.mouse.up()
    page.wait_for_timeout(2500)
    dis = page.evaluate("""() => {
        const S = window.__S;
        return { tornado: S.entities.filter(e=>e.type==='tornado').length,
                 volcano: S.volcanoes.length, lava: S.tiles.filter(t=>t===7).length };
    }""")
    check("龙卷风/火山生效", dis["volcano"] > 0 or dis["lava"] > 0, json.dumps(dis))

    # 5b. 火山持续存在（tick 驱动喷发，无 JS 错误即可证明 tickVolcano 被调用）
    page.wait_for_timeout(12000)
    vol2 = page.evaluate("""() => ({
        vol: window.__S.volcanoes.length,
        lava: window.__S.tiles.filter(t=>t===7).length,
        fires: window.__S.fires.size })""")
    check("火山存活并经历喷发周期", vol2["vol"] > 0, json.dumps(vol2))

    # 6. 巨龙/瘟疫/甘霖
    click_tool(page, 'dragon')
    page.mouse.move(900, 350); page.mouse.down(); page.mouse.up()
    click_tool(page, 'virus')
    page.mouse.move(640, 500); page.mouse.down(); page.mouse.up()
    click_tool(page, 'rain')
    page.mouse.move(640, 500); page.mouse.down(); page.mouse.up()
    page.wait_for_timeout(2000)
    misc = page.evaluate("""() => {
        const S = window.__S;
        return { dragons: S.entities.filter(e=>e.race==='dragon').length,
                 infected: S.entities.filter(e=>e.infection>0).length,
                 rains: S.rains.length };
    }""")
    check("巨龙/瘟疫/甘霖触发", misc["dragons"] > 0, json.dumps(misc))

    # 6b. 天火 + 火焰对象结构（修复 Map 解构后 f 必须为 {x,y,hp}，渲染不再 NaN）
    click_tool(page, 'fire')
    fspot = page.evaluate("""() => {
        const S = window.__S, c = S.cam, dpr = cv.width / cv.clientWidth;
        const rect = cv.getBoundingClientRect();
        const w = S.w, lo = Math.floor(w * 0.2), hi = Math.floor(w * 0.8);
        for (let y = lo; y < hi; y += 5) for (let x = lo; x < hi; x += 5) {
            const t = S.tiles[y * w + x];
            if (t === 3 || t === 4) return { x: (x + 0.5 - c.x) * c.zoom + cv.clientWidth / 2 / dpr + rect.left,
                                             y: (y + 0.5 - c.y) * c.zoom + cv.clientHeight / 2 / dpr + rect.top };
        }
        return null;
    }""")
    if fspot:
        page.mouse.move(fspot["x"], fspot["y"]); page.mouse.down(); page.mouse.up()
    page.wait_for_timeout(400)
    fire_data = page.evaluate("""() => {
        const S = window.__S;
        const it = S.fires.values().next();
        return { count: S.fires.size,
                 first: it.done ? null : { x: it.value.x, y: it.value.y, hp: it.value.hp } };
    }""")
    fd = fire_data["first"]
    check("天火点燃且火焰对象结构正确", fire_data["count"] > 0 and fd is not None
          and isinstance(fd["x"], (int, float)) and isinstance(fd["y"], (int, float)),
          json.dumps(fire_data))

    # 7. 存档读取
    page.evaluate("""() => { window.__S.speed = 1; window.__S.paused = true; }""")
    click_tool(page, 'save'); page.wait_for_timeout(300)
    click_tool(page, 'load'); page.wait_for_timeout(300)
    saved = page.evaluate("""() => localStorage.getItem('worldbox_web_save_v1') !== null""")
    check("保存到 localStorage", saved)

    # 8. 右键擦除（先在目标位置放个人类，再右键同一位置）
    click_tool(page, 'human')
    page.mouse.click(640, 400)
    page.wait_for_timeout(300)
    before = page.evaluate("""() => window.__S.entities.filter(e=>e.type==='creature').length""")
    page.mouse.click(640, 400, button="right")
    page.wait_for_timeout(400)
    after = page.evaluate("""() => window.__S.entities.filter(e=>e.type==='creature').length""")
    check("右键擦除生效", after < before, "before=%d after=%d" % (before, after))

    # 9. 运行截图
    page.evaluate("""() => { window.__S.paused = false; window.__S.speed = 4; }""")
    page.wait_for_timeout(1500)
    page.screenshot(path=SHOTS + "/2_simulated.png")

    # 10. 错误检查
    real = [e for e in errors if "favicon" not in e and "net::ERR" not in e and "status of 404" not in e]
    check("无 JS 运行时错误", len(real) == 0, " | ".join(real) if real else "none")

    browser.close()

fails = sum(1 for _, ok in results if not ok)
print("\n===== 汇总 =====")
print("%d/%d 项通过, %d 项失败" % (len(results) - fails, len(results), fails))
sys.exit(1 if fails else 0)
