import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseAdaptiveDifficulty } from '../adaptiveSelection';
import { selectCalibratedP6Question } from '../p6CalibratedSelection';
import { InMemoryQuestionReader } from '../memory';
import type { LearningQuestion } from '../types';

const makeQuestion=(id:string,difficulty:number,extra:Partial<LearningQuestion>={}):LearningQuestion=>({
 questionId:id,objectiveId:'obj',level:'P6',pathway:'Standard',purpose:'guided_practice',
 format:'numeric_input',difficulty,difficultyBand:'standard',variantFamilyId:'vf-'+id,
 publicationStatus:'published',isActive:true,quarantineStatus:'none',requiresHumanReview:false,source:'reviewed_bank',...extra
});
test('one or two scored responses keep the latest observed difficulty',()=>{
 assert.equal(chooseAdaptiveDifficulty([{outcome:'correct',difficulty:3}],1),3);
 assert.equal(chooseAdaptiveDifficulty([{outcome:'correct',difficulty:4},{outcome:'incorrect',difficulty:3}],1),4);
});
test('four or five recent correct responses raise the target one level',()=>{
 assert.equal(chooseAdaptiveDifficulty([
  {outcome:'correct',difficulty:4},{outcome:'correct',difficulty:4},{outcome:'correct',difficulty:3},
  {outcome:'correct',difficulty:3},{outcome:'incorrect',difficulty:3}],1),5);
});
test('two or fewer recent correct responses lower the target one level',()=>{
 assert.equal(chooseAdaptiveDifficulty([
  {outcome:'incorrect',difficulty:6},{outcome:'correct',difficulty:6},{outcome:'incorrect',difficulty:5},
  {outcome:'incorrect',difficulty:5},{outcome:'correct',difficulty:5}],1),5);
});
test('skips do not count as incorrect evidence',()=>{
 assert.equal(chooseAdaptiveDifficulty([
  {outcome:'skipped',difficulty:8},{outcome:'correct',difficulty:5},{outcome:'incorrect',difficulty:5},{outcome:'correct',difficulty:4}],1),5);
 assert.equal(chooseAdaptiveDifficulty([{outcome:'skipped',difficulty:8},{outcome:'skipped',difficulty:7}],1),1);
});
test('calibration stays within the internal 1–10 range',()=>{
 assert.equal(chooseAdaptiveDifficulty([{outcome:'correct',difficulty:10},{outcome:'correct',difficulty:9},{outcome:'correct',difficulty:9}],1),10);
 assert.equal(chooseAdaptiveDifficulty([{outcome:'incorrect',difficulty:1},{outcome:'incorrect',difficulty:2},{outcome:'incorrect',difficulty:2}],1),1);
});
test('P6 calibrated selector prefers the nearest eligible unexposed question',async()=>{
 const reader=new InMemoryQuestionReader([
  makeQuestion('q1',4),makeQuestion('q2',6),makeQuestion('q3',7,{variantFamilyId:'recent'})
 ]);
 const selected=await selectCalibratedP6Question({
  objectiveId:'obj',level:'P6',pathway:'Standard',purpose:'guided_practice',targetLevel:6,
  exposedQuestionIds:['q1'],recentVariantFamilies:['recent'],recentFormats:[],allowPurposeFallback:false
 },reader);
 assert.equal(selected?.questionId,'q2');
});
test('P6 selector refuses generated and held preview content',async()=>{
 const reader=new InMemoryQuestionReader([
  makeQuestion('generated',5,{source:'generated'}),
  makeQuestion('held',5,{requiresHumanReview:true}),
  makeQuestion('quarantined',5,{quarantineStatus:'quarantined_hint_leak'})
 ]);
 const selected=await selectCalibratedP6Question({
  objectiveId:'obj',level:'P6',pathway:'Standard',purpose:'guided_practice',targetLevel:5,
  exposedQuestionIds:[],recentVariantFamilies:[],recentFormats:[],allowPurposeFallback:false
 },reader);
 assert.equal(selected,null);
});
