"""Nghiệm thu tài khoản demo và bố cục Admin trên Compose cục bộ."""

import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from admin_select import choose, select_box


def main():
    base = "http://127.0.0.1:13077"
    api = "http://127.0.0.1:18077/api/v1"
    email = "admin.demo@example.com"
    password = os.environ["CAREERREC_DEMO_PASSWORD"]
    output = Path(os.environ["CAREERREC_REVIEW_EVIDENCE"])
    output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 950})
        assert page.request.get(api + "/admin/data-sync").status == 401
        page.goto(base + "/login")
        page.locator('input[type="email"]').fill(email)
        password_field = page.locator('input[type="password"]')
        password_field.fill(password)
        page.get_by_role("button", name="Hiện mật khẩu").press("Enter")
        expect(page.get_by_role("button", name="Ẩn mật khẩu")).to_be_focused()
        page.get_by_role("button", name="Ẩn mật khẩu").press("Space")
        expect(password_field).to_have_value(password)
        page.locator('button[type="submit"]').click()
        page.wait_for_url("**/admin")
        for width in (1440, 1280, 768, 390):
            page.set_viewport_size({"width": width, "height": 950})
            page.goto(base + "/admin/data-sync")
            expect(page.get_by_role("heading", name="Nguồn & đồng bộ dữ liệu")).to_be_visible()
            expect(page.get_by_text("Tổng quan sát", exact=True)).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.screenshot(path=output / f"demo-data-sync-{width}.png")
        for screen, path in (
            ("bao-cao", "/admin"), ("tai-khoan", "/admin/users"),
            ("danh-muc-nghe", "/admin/taxonomy"), ("danh-muc-ky-nang", "/admin/taxonomy?tab=skills"),
            ("lmi", "/admin/lmi"), ("nhap-lmi", "/admin/lmi?tab=import"),
            ("lich-su-lmi", "/admin/lmi?tab=history"), ("chat-luong", "/admin/data-quality"),
            ("audit", "/admin/audit"), ("cai-dat", "/admin/settings"), ("kiem-duyet", "/admin/moderation"),
        ):
            page.set_viewport_size({"width": 1440, "height": 950})
            page.goto(base + path)
            expect(page.locator("h1").first).to_be_visible()
            assert page.url == base + path, (screen, page.url)
            page.wait_for_load_state("networkidle")
            for width in (1440, 1280, 768, 390):
                page.set_viewport_size({"width": width, "height": 950})
                page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), (screen, width)
                if width in (1440, 390):
                    page.screenshot(path=output / f"demo-{screen}-{width}.png")
        page.goto(base + "/admin/settings")
        density = select_box(page, "Mật độ bảng")
        initial = density.input_value()
        alternate = "Gọn" if initial == "Tiêu chuẩn" else "Tiêu chuẩn"
        choose(page, "Mật độ bảng", alternate)
        page.reload()
        expect(density).to_have_value(alternate)
        choose(page, "Mật độ bảng", initial)
        page.reload()
        expect(density).to_have_value(initial)
        page.get_by_role("button", name="Tài khoản cá nhân").click()
        expect(page.get_by_role("link", name="Cài đặt tài khoản")).to_have_count(1)
        page.get_by_role("button", name="Đăng xuất", exact=True).last.click()
        page.goto(base + "/admin/data-sync")
        page.wait_for_url("**/login**")
        browser.close()
    print("PASS · Tài khoản demo, quyền Admin, mật khẩu bằng bàn phím, đăng xuất và 4 kích thước.")


if __name__ == "__main__":
    main()
