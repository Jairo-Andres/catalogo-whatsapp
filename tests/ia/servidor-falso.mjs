// Imita la API de mensajes de Anthropic para las pruebas de navegador: sin clave real y sin costo.
import { createServer } from "node:http";

const answer = {
  hay_producto: true,
  nombre: "Torta rosada sugerida",
  descripcion: "Torta redonda de color rosado.",
  categoria: "Tortas",
};

createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) return res.writeHead(200).end("ok");
    const { model, messages } = JSON.parse(body);
    const image = messages[0].content.find((b) => b.type === "image");
    const valid = req.headers.authorization && image?.source.media_type === "image/jpeg";
    res.writeHead(valid ? 200 : 400, { "content-type": "application/json" });
    res.end(
      JSON.stringify(
        valid
          ? {
              id: "msg_prueba",
              type: "message",
              role: "assistant",
              model,
              content: [{ type: "text", text: JSON.stringify(answer) }],
              stop_reason: "end_turn",
              stop_sequence: null,
              usage: { input_tokens: 1500, output_tokens: 120 },
            }
          : { type: "error", error: { type: "invalid_request_error", message: "Petición no válida" } },
      ),
    );
  });
}).listen(4320, "127.0.0.1");
