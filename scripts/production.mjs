import {readFileSync,writeFileSync} from 'node:fs'
import {primaryOrigin} from '../server/domain.mjs'
// Wrangler's local mode may run AI remotely. Only bind AI in the public configuration.
const base=JSON.parse(readFileSync('wrangler.jsonc','utf-8'))
const production={
  ...base,
  routes:[{pattern:new URL(primaryOrigin).hostname,custom_domain:true}],
  assets:{...base.assets,run_worker_first:['/api/*','/','/index.html','/cn/*','/examples/*','/us','/us/*','/robots.txt','/sitemap.xml']},
  vars:{APP_ORIGIN:primaryOrigin},
  ai:{binding:'AI'}
}
writeFileSync('wrangler.production.json',JSON.stringify(production,null,2)+'\n')
