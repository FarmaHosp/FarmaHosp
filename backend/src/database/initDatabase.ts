import { readFileSync } from "fs";
import {pool} from "./db.js";

export async function inicializarBanco() {

  const createTable = readFileSync("./src/database/migrations/001_create_tabels.sql", "utf-8");
  const insetTable = readFileSync("./src/database/migrations/002_seed_database.sql", "utf-8");


  //await pool.query(createTable);
 // await pool.query(insetTable);

  //const createTable = readFileSync("./src/database/migrations/001_create_tabels.sql", "utf-8")
  await pool.query(createTable);


  console.log("Inicialização bem suscedida");
}