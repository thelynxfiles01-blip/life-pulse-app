import {writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
if(process.env.CF_PAGES_BRANCH!=='qa/dependency-diagnostics-20261230') throw new Error('Isolated preview only');
writeFileSync('package.json', "{\n  \"name\": \"life-pulse\",\n  \"private\": true,\n  \"version\": \"1.0.0\",\n  \"type\": \"module\",\n  \"scripts\": {\n    \"dev\": \"vite\",\n    \"build\": \"vite build && node scripts/generate-seo.mjs\",\n    \"preview\": \"vite preview\",\n    \"dev:cloudflare\": \"npm run build && wrangler pages dev dist\",\n    \"deploy:cloudflare\": \"npm run build && wrangler pages deploy dist --project-name life-pulse-app\",\n    \"typecheck\": \"tsc --noEmit\",\n    \"typecheck:cloudflare\": \"tsc --noEmit -p tsconfig.cloudflare.json\",\n    \"test:routes\": \"node tests/simulate_routes.cjs\",\n    \"test:seo\": \"node tests/test_seo.mjs\",\n    \"test:release\": \"python tests/simulate_release.py && npm run test:syntax && node tests/simulate_routes.cjs && npm run test:unit && node tests/test_seo.mjs\",\n    \"test:continuity\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/continuity.ts src/lifeHistory.ts && node tests/continuity.test.mjs\",\n    \"test:intelligence\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/pulseEngine.ts src/futureSelf.ts src/coreSync.ts src/balanceEvidence.ts src/localTime.ts src/lifeCoverage.ts src/weeklyPlan.ts src/weeklyStrategy.ts src/personality.ts && node tests/pulseEngine.test.mjs && node tests/futureSelf.test.mjs && node tests/coreSync.test.mjs && node tests/intelligence.test.mjs && node tests/lifeCoverage.test.mjs && node tests/weeklyPlan.test.mjs\",\n    \"test:auth\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/lib/authErrors.ts && node tests/authErrors.test.mjs\",\n    \"test:life-history\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/continuity.ts src/lifeHistory.ts && node tests/lifeHistory.test.mjs\",\n    \"test:unit\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/continuity.ts src/lifeHistory.ts && node tests/continuity.test.mjs && node tests/lifeHistory.test.mjs && npm run test:handoff && npm run test:pulse && npm run test:decision\",\n    \"test:pulse\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/pulseEngine.ts && node tests/pulseEngine.test.mjs\",\n    \"test:syntax\": \"node tests/check_ts_syntax.cjs\",\n    \"test:handoff\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/quickResetHandoff.ts && node tests/quickResetHandoff.test.mjs\",\n    \"test:decision\": \"tsc --target ES2020 --module ES2020 --moduleResolution node --outDir .test-build src/decisionContinuity.ts src/decisionTimeBudget.ts src/decisionEvidence.ts && node tests/decisionContinuity.test.mjs && node tests/decisionTimeBudget.test.mjs && node tests/decisionEvidence.test.mjs\"\n  },\n  \"dependencies\": {\n    \"firebase\": \"13.5.1\",\n    \"lucide-react\": \"^0.469.0\",\n    \"react\": \"^19.3.1\",\n    \"react-dom\": \"^19.3.1\"\n  },\n  \"devDependencies\": {\n    \"@cloudflare/workers-types\": \"^5.20261120.1\",\n    \"@types/react\": \"^19.3.0\",\n    \"@types/react-dom\": \"^19.3.0\",\n    \"@vitejs/plugin-react\": \"^6.3.0\",\n    \"autoprefixer\": \"^10.4.0\",\n    \"postcss\": \"^8.4.0\",\n    \"tailwindcss\": \"^3.4.0\",\n    \"typescript\": \"^5.7.0\",\n    \"vite\": \"^8.3.8\",\n    \"wrangler\": \"^4.166.0\"\n  },\n  \"engines\": {\n    \"node\": \">=24.12.0\"\n  }\n}\n");
console.log('QA_NODE',process.version);
if(Number(process.versions.node.split('.')[0])<24) throw new Error('Node 24 required');
function run(command,args) {
 console.log('QA_START',command,...args);
 const result=spawnSync(command,args,{stdio:'inherit',env:process.env});
 if(result.error) throw result.error;
 if(result.status!==0) throw new Error('QA_FAILED '+command+' '+args.join(' '));
 console.log('QA_PASSED',command,...args);
}
run('npm',['ci','--no-audit','--no-fund']);
run('npm',['audit','--audit-level=high']);
run('npm',['run','typecheck']);
run('npm',['run','typecheck:cloudflare']);
run('npm',['run','test:release']);
run('npm',['run','test:intelligence']);
run('node',['tests/capacity-local.test.mjs']);
run('npm',['run','build']);
run('node',['scripts/check-landing-bundle.mjs']);
console.log('QA_ALL_RELEASE_CHECKS_PASSED');
