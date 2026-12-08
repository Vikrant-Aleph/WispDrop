import {appendFileSync} from 'node:fs';

// Use the runner's tag name as data and emit only a fixed boolean to GitHub Actions.
// A prerelease tag is vX.Y.Z-beta.N; a stable tag is vX.Y.Z.
const prereleaseTag = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-beta\.(0|[1-9][0-9]*)$/;
appendFileSync(process.env.GITHUB_OUTPUT, `is_prerelease=${prereleaseTag.test(process.env.GITHUB_REF_NAME)}\n`);
