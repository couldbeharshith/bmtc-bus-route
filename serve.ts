const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT || 3000),
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/" || path === "/index.html")
      return new Response(Bun.file("out/index.html"));
    if (path === "/app.webmanifest")
      return new Response(Bun.file("out/app.webmanifest", { type: "application/manifest+json" }));
    if (["/sw.js", "/192.png", "/512.png"].includes(path))
      return new Response(Bun.file("out" + path));
    return new Response("Not found", { status: 404 });
  },
});
console.log(server.url.href);
