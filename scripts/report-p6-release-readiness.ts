import { buildP6ReleaseReadiness, P6_LIVE_RELEASE_STATE } from './p6ReleaseReadiness';

const readiness = buildP6ReleaseReadiness();
console.log(JSON.stringify({ ...readiness, liveReleaseState: P6_LIVE_RELEASE_STATE }, null, 2));
