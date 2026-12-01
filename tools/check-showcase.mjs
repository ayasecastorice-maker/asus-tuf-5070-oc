// Usage: node tools/check-showcase.mjs [http(s) site URL] [--screenshots DIRECTORY]
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import { preview } from 'vite'
const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const args = process.argv.slice(2)
const shots = args.indexOf('--screenshots')
const folder = shots >= 0 ? path.resolve(args[shots + 1]) : null
const online = args.find((a) => /^https?:\/\//.test(a))
const hash = (buffer) => createHash('sha256').update(buffer).digest('hex')
let browser, server
try {
  if (folder) await fs.mkdir(folder, { recursive: true })
  let base = online
  if (!base) {
    const html = await fs.readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
    const entry = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1]
    assert.ok(entry, 'Build with npm run build before previewing the site')
    const mount = new URL('..', new URL(entry, 'http://127.0.0.1/')).pathname
    server = await preview({ base: mount, preview: { host: '127.0.0.1', port: 0, open: false }, logLevel: 'error' })
    base = 'http://127.0.0.1:' + server.httpServer.address().port + mount
  }
  browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
  page.setDefaultTimeout(35000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().startsWith(new URL(base).origin) && r.status() >= 400)
      errors.push(r.status() + ' ' + r.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error' && /Shader Error|GL_INVALID|THREE.WebGLProgram/i.test(m.text()))
      errors.push(m.text())
  })
  async function enter(id) {
    await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id)
    await page.waitForTimeout(380)
  }
  async function screenshot(file, el) {
    if (!folder) return
    const opts = { animations: 'disabled' }
    const png = el ? await el.screenshot(opts) : await page.screenshot(opts)
    const webp = await page.evaluate(async (base64) => {
      const input = await fetch('data:image/png;base64,' + base64)
      const pixels = await createImageBitmap(await input.blob())
      const frame = document.createElement('canvas')
      frame.width = pixels.width
      frame.height = pixels.height
      frame.getContext('2d').drawImage(pixels, 0, 0)
      pixels.close()
      return frame.toDataURL('image/webp', 0.93).split(',')[1]
    }, png.toString('base64'))
    await fs.writeFile(path.join(folder, file + '.webp'), Buffer.from(webp, 'base64'))
  }
  async function assertFilmVisible(holder) {
    const film = holder.locator('canvas[data-presented]')
    await film.waitFor()
    const visible = await page.screenshot()
    const previous = await film.evaluate((c) => {
      const old = c.style.visibility
      c.style.visibility = 'hidden'
      return old
    })
    let backdrop
    try {
      backdrop = await page.screenshot()
    } finally {
      await film.evaluate((c, old) => { c.style.visibility = old }, previous)
    }
    const coverage = await page.evaluate(async (captures) => {
      const pixels = await Promise.all(captures.map(async (encoded) => {
        const input = await fetch('data:image/png;base64,' + encoded)
        const image = await createImageBitmap(await input.blob())
        const scratch = new OffscreenCanvas(image.width, image.height)
        const ctx = scratch.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(image, 0, 0)
        const samples = ctx.getImageData(0, 0, image.width, image.height).data
        image.close()
        return samples
      }))
      let changed = 0
      const [a, b] = pixels
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]) > 24) changed++
      }
      return changed / (a.length / 4)
    }, [visible, backdrop].map((png) => png.toString('base64')))
    assert.ok(coverage > 0.02, 'The model must visibly cover the stage. Screenshot pixel coverage: ' + coverage)
  }
  const response = await page.goto(base + '#overview', { waitUntil: 'domcontentloaded', timeout: 90000 })
  assert.equal(response.status(), 200)
  await page.locator('.hero-model img').evaluate((i) => i.decode())
  await page.evaluate(() => document.fonts.ready)
  await screenshot('overview')
  await page.evaluate(() => scrollTo({ top: 230, behavior: 'instant' }))
  await page.waitForFunction(() => Number(document.querySelector('.tuf-product-hero canvas')?.dataset.presented) > 0)
  await assertFilmVisible(page.locator('.tuf-product-hero'))
  await enter('overview')
  await page.getByRole('link', { name: '进入 3D 影棚' }).click()
  const canvas = page.locator('.tuf-product-studio[data-renderer=webgl] canvas')
  await canvas.waitFor({ timeout: 90000 })
  const views = page.locator('.studio-controls')
  await views.getByRole('button', { name: '日光', exact: true }).click()
  const faces = new Set()
  for (const name of ['风扇面', '供电侧', '金手指侧', '接口端', '尾端', '背板']) {
    await views.getByRole('button', { name, exact: true }).click()
    await page.waitForTimeout(120)
    faces.add(hash(await canvas.screenshot()))
  }
  assert.equal(faces.size, 6)
  await screenshot('studio', page.locator('.studio-frame'))
  const back = hash(await canvas.screenshot())
  await page.locator('.studio-controls').getByRole('button', { name: '斜视', exact: true }).click()
  await page.locator('.studio-controls').getByRole('button', { name: '日光', exact: true }).click()
  await page.waitForTimeout(280)
  assert.notEqual(back, hash(await canvas.screenshot()))
  const cb = await canvas.boundingBox(),
    cx = cb.x + cb.width * 0.48,
    cy = cb.y + cb.height * 0.52
  const prior = hash(await canvas.screenshot())
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx + 145, cy - 28, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  assert.notEqual(prior, hash(await canvas.screenshot()))
  const rotated = hash(await canvas.screenshot())
  const scrollBeforeZoom = await page.evaluate(() => scrollY)
  await page.mouse.move(cx + 120, cy)
  await page.mouse.wheel(0, -240)
  await page.waitForTimeout(250)
  assert.notEqual(rotated, hash(await canvas.screenshot()))
  assert.ok(Math.abs((await page.evaluate(() => scrollY)) - scrollBeforeZoom) < 2)
  await page.getByRole('button', { name: '展开影棚' }).click()
  assert.equal(await page.getByRole('dialog').count(), 1)
  await page.keyboard.press('Escape')
  assert.equal(await page.getByRole('dialog').count(), 0)
  await enter('explode')
  await page.locator('.exp-steps button').nth(3).click()
  await page.waitForFunction(
    () =>
      document.querySelector('.exp-steps button:nth-child(4)').getAttribute('aria-pressed') === 'true',
  )
  await page.locator('.tuf-product-explode svg circle').waitFor()
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.tuf-product-explode canvas[data-presented]')
    return canvas && Number(canvas.dataset.presented) >= 30 && Number(canvas.dataset.presented) < 40
  })
  await assertFilmVisible(page.locator('.tuf-product-explode'))
  await screenshot('explode', page.locator('.explode-stick'))
  await enter('atlas')
  await page.getByRole('button', { name: '背板开孔' }).click()
  await page.locator('.plate img').evaluate((i) => i.decode())
  assert.match(await page.locator('.plate img').getAttribute('src'), /back-detail/)
  for (const [name, asset] of [['接口挡板', 'io-detail'], ['核心背面', 'core-detail']]) {
    await page.locator('#atlas').getByRole('button', { name }).click()
    const plate = page.locator('.plate img')
    await plate.evaluate((im) => im.decode())
    assert.ok(new URL(await plate.getAttribute('src'), base).pathname.endsWith('/' + asset + '.webp'))
  }
  await enter('thermal')
  const t = page.getByRole('slider', { name: '模拟 GPU 温度' })
  await t.focus()
  await t.press('Home')
  assert.match(await page.locator('.temp-display').innerText(), /停转/)
  for (let i = 35; i < 53; i++) await t.press('ArrowRight')
  assert.match(await page.locator('.temp-display').innerText(), /停转/)
  await t.press('End')
  assert.match(await page.locator('.temp-display').innerText(), /运转/)
  await page.getByRole('button', { name: '红外示意' }).click()
  await page.waitForFunction(
    () =>
      document.querySelector('.tuf-product-thermal img')?.getAttribute('src')?.includes('ir-') ||
      document.querySelector('.tuf-product-thermal[data-renderer="webgl"]'),
  )
  await screenshot('thermal', page.locator('.lab-grid'))
  await enter('bios')
  await page.locator('.firmware-plate img').evaluate((i) => i.decode())
  const bios = page.locator('#bios')
  await bios.getByText('Quiet', { exact: true }).click()
  assert.match(await bios.locator('output').innerText(), /Quiet \/ Default[\s\S]*2610/)
  await bios.getByText('OC Mode', { exact: true }).click()
  assert.match(await bios.locator('output').innerText(), /Quiet \/ OC Mode[\s\S]*2640/)
  await bios.getByText('Performance', { exact: true }).click()
  assert.match(await bios.locator('output').innerText(), /Performance \/ OC Mode[\s\S]*2640/)
  await enter('architecture')
  await page.getByRole('button', { name: 'GDDR7', exact: true }).click()
  assert.match(await page.locator('.big-reading').innerText(), /672/)
  await enter('io')
  for (const i of [1, 2, 3, 4]) await page.locator('.port-buttons button').nth(i).click()
  assert.equal(await page.locator('.port-buttons button[aria-pressed=true]').count(), 4)
  assert.match(await page.locator('.io-config p').innerText(), /已选满/)
  await enter('fit')
  await page.getByRole('spinbutton', { name: '长度净空（毫米）' }).fill('300')
  assert.match(await page.locator('.fit-result').innerText(), /不足/)
  await page.getByRole('spinbutton', { name: '长度净空（毫米）' }).fill('350')
  assert.match(await page.locator('.fit-result').innerText(), /满足/)
  await enter('specs')
  await page.getByRole('textbox', { name: '搜索规格' }).fill('HDMI')
  assert.equal(await page.locator('.spec-table>div').count(), 1)
  await page.setViewportSize({ width: 390, height: 844 })
  await enter('overview')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
  await screenshot('mobile')
  await page.getByRole('button', { name: '打开章节目录' }).click()
  await page.locator('#nav-all').getByRole('link', { name: '装机校核' }).click()
  assert.equal(await page.locator('#nav-all').count(), 0)
  assert.match(page.url(), /#fit$/)
  assert.deepEqual(errors, [])
  console.log(
    'Verified ten chapters, orbit and presets, exploded anchors, fan hysteresis, independent BIOS and clock controls, port limits, dimensions, spec search and mobile navigation.',
  )
  const fallback = await browser.newPage({ viewport: { width: 900, height: 700 } })
  await fallback.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return String(type).includes('webgl') ? null : original.call(this, type, ...rest)
    }
  })
  await fallback.goto(base + '#studio', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await fallback.locator('.studio-controls').getByRole('button', { name: '背板', exact: true }).click()
  await fallback.waitForFunction(() =>
    document.querySelector('.tuf-product-studio img')?.src.includes('back.webp'),
  )
  const img = fallback.locator('.tuf-product-studio img')
  await img.evaluate((im) => im.decode())
  const rect = await img.boundingBox(),
    x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2
  await fallback.mouse.move(x, y)
  await fallback.mouse.down()
  await fallback.mouse.move(x + 100, y, { steps: 8 })
  await fallback.mouse.up()
  await fallback.waitForFunction(() =>
    document.querySelector('.tuf-product-studio img')?.src.includes('/orbit/'),
  )
  console.log('Verified WebGL-free studio uses the model turntable and responds to dragging.')
} finally {
  await browser?.close()
  if (server) await new Promise((r) => server.httpServer.close(r))
}
