import express from "express";
const PORT = 3000;
const app = express();

app.get("/", (req, res) => {
  res.send("API funcionando!");
});

app.listen(PORT, () => {
  console.log(`Rodando na porta ${PORT}`);
});