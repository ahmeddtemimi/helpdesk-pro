import "dotenv/config";
import app from "./app";

const PORT = parseInt(process.env.PORT || "5001", 10);

app.listen(PORT, () => {
  console.log(`HelpDesk Pro API listening on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});
