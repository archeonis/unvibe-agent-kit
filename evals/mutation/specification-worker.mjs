import { inspectSpecification } from "./specification.mjs";

let input = "";
for await (const chunk of process.stdin) input += chunk;
console.log(JSON.stringify(await inspectSpecification(process.cwd(),JSON.parse(input))));
