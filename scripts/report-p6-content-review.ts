import { p6ReviewDecision, readP6ReviewManifest, readP6SourceDigests } from './p6ContentReview';

const manifest = readP6ReviewManifest();
const digests = readP6SourceDigests();
console.log(JSON.stringify(Object.entries(digests).map(([topicId, digest]) => ({
  topicId, digest, decision: p6ReviewDecision(topicId, digest, manifest),
})), null, 2));
