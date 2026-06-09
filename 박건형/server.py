import http.server
import socketserver
import urllib.request
import urllib.parse
import sys
import io

PORT = 8000

class ProxyHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # Check if the request is for the NEIS API proxy
        if self.path.startswith('/api/'):
            # Path format: /api/mealServiceDietInfo?Type=json...
            # Extract target path: mealServiceDietInfo?Type=json...
            target_path = self.path[len('/api/'):]
            target_url = f"https://open.neis.go.kr/hub/{target_path}"
            
            try:
                # Forward request to NEIS API
                req = urllib.request.Request(target_url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req) as response:
                    content = response.read()
                    
                    # Send response back to browser
                    self.send_response(200)
                    self.send_header('Content-Type', 'application/json; charset=utf-8')
                    self.send_header('Access-Control-Allow-Origin', '*')
                    self.end_headers()
                    self.wfile.write(content)
            except Exception as e:
                self.send_response(500)
                self.end_headers()
                self.wfile.write(str(e).encode('utf-8'))
        else:
            # Fallback to serving static files
            super().do_GET()

if __name__ == '__main__':
    # Force UTF-8 encoding for standard output in Windows
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

    handler = ProxyHTTPRequestHandler
    # Allow address reuse
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("", PORT), handler) as httpd:
        print(f"Serving at http://localhost:{PORT}")
        httpd.serve_forever()
