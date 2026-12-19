// Configurazione di Cucumber (prove BDD in Gherkin). Uso: npx cucumber-js   oppure   node tester/esegui-bdd.js
module.exports = {
  default: {
    paths: ["tester/features/**/*.feature"],
    require: ["tester/steps/**/*.js"],
    format: ["progress", "json:tester/cucumber.json"],
    formatOptions: { snippetInterface: "async-await" }
  }
};
