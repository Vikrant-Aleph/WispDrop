import {appendFileSync} from 'node:fs';

// Use the runner's tag name as data and emit only a fixed boolean to GitHub Actions.
const betaTag = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-beta\.(0|[1-9][0-9]*)$/;
appendFileSync(process.env.GITHUB_OUTPUT, `is_beta=${betaTag.test(process.env.GITHUB_REF_NAME)}\n`);
