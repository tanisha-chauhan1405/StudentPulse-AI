import '../config/loadEnv.js';
import { runEvaluationSuite } from '../routes/evaluationRoutes.js';

const report = runEvaluationSuite();

console.log('\n=== StudentPulse AI — Benchmark & Bias Audit Report ===');
console.log(`Mode: ${report.activeModel}`);
console.log(`Pass Rate: ${report.passedCount}/${report.totalTests} (${report.passRate}%)\n`);

for (const test of report.results) {
  const icon = test.passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] (${test.category}) ${test.name}`);
  console.log(`       Metric: ${test.metric}`);
}

console.log('\nSafety Guardrails Active:');
for (const g of report.guardrails) {
  console.log(` - ${g}`);
}
console.log('');

if (report.passedCount !== report.totalTests) {
  process.exit(1);
}
