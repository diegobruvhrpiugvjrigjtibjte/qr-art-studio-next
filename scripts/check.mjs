import { readFile, access } from "node:fs/promises";

const required = ["public/index.html", "public/styles.css", "public/app.js"];
await Promise.all(required.map((file) => access(file)));

const files = await Promise.all(required.map((file) => readFile(file, "utf8")));
const merged = [files[0], files[2]].join("\n").toLowerCase();
const forbidden = ["lacarbonaradiego37", "gmail.com", "2025", "tailwindcss.com"];
const found = forbidden.filter((term) => merged.includes(term));

if (found.length) {
  throw new Error(`Contenuti non consentiti trovati: ${found.join(", ")}`);
}

if (!files[0].includes("styles.css") || !files[0].includes("app.js")) {
  throw new Error("index.html non collega correttamente CSS e JavaScript.");
}

console.log("Controlli completati: struttura, privacy e riferimenti OK.");
