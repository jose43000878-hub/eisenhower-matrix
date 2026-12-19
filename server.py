"""
Eisenhower Matrix 本機啟動器
用法：在 cmd 輸入  python server.py
停止：在視窗裡按 Ctrl + C
"""

import http.server
import os
import webbrowser

HOST = "127.0.0.1"   # 只允許「這台電腦」連線，別人連不進來（比較安全）
PORT = 8000          # 固定埠號，不要隨便改
URL = f"http://localhost:{PORT}/"


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    """送檔案的小幫手：多加一行「不要快取」，改完程式按 F5 就能看到新內容。"""

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class LocalServer(http.server.ThreadingHTTPServer):
    """Windows 預設允許兩個程式共用同一個埠號。
    這裡把它關掉，第二次啟動時才能偵測到「埠號已被占用」。"""

    allow_reuse_address = os.name != "nt"   # "nt" 代表 Windows


def main():
    # 不管從哪裡執行，都先切換到「這個檔案所在的資料夾」
    os.chdir(os.path.dirname(os.path.abspath(__file__)))

    try:
        server = LocalServer((HOST, PORT), NoCacheHandler)
    except OSError:
        print(f"埠號 {PORT} 已被使用，可能伺服器已經在執行。")
        print(f"直接幫你開啟瀏覽器：{URL}")
        webbrowser.open(URL)
        return

    print("=" * 44)
    print("  Eisenhower Matrix 已啟動")
    print(f"  網址：{URL}")
    print("  關閉方式：按 Ctrl + C，或直接關掉這個視窗")
    print("=" * 44)

    webbrowser.open(URL)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n伺服器已關閉。")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()