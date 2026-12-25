import {randomBytes} from 'node:crypto'
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
mkdirSync('data',{recursive:true,mode:0o700})
if(!existsSync('data/owner.json'))writeFileSync('data/owner.json',JSON.stringify({OWNER_TOKEN:randomBytes(32).toString('hex')}),{flag:'wx',mode:0o600})
