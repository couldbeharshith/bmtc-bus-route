const server = Bun.serve({
  hostname: "127.0.0.1",
  port: Number(process.env.PORT || 3000),
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === "/" || path === "/index.html")
      return new Response(Bun.file("out/index.html"));
    if (path === "/sw.js") return new Response(Bun.file("out/sw.js"));
    return new Response("Not found", { status: 404 });
  },
});
console.log(server.url.href);
