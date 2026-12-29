import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import app from "./app";

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`CarePlus API listening on http://localhost:${port}`);
});
