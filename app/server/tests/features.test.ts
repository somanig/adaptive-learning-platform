import assert from 'node:assert/strict';
import test from 'node:test';
import type { ErrorBody } from '../errors';
import { seedFeatureData } from '../seedFeatures';
import { call, countRows, DEMO, questionAnswer, signIn, startServer, studentIdOf, userIdOf } from './helpers';

/**
 * The wider app: subjects and practice methods, coins and the pet shop,
 * stories, friends and the study circle, the teacher view, updates, donations,
 * the role lock and admin sign-in.
 */
test('the wider app works end to end', async () => {
  const server = await startServer();
  seedFeatureData(server.ctx);
  const base = server.baseUrl;

  const admin = await signIn(base, ...DEMO.admin);
  const student = await signIn(base, ...DEMO.studentTwo);
  const teacher = await signIn(base, 'teacher.demo', 'demo-teacher-1');
  const parent = await signIn(base, ...DEMO.guardian);

  try {
    await test('subjects are listed and the shell knows what is open', async () => {
      const subjects = await call(base, '/api/content/subjects', { cookie: student });
      assert.equal(subjects.status, 200);
      assert.equal((subjects.body.subjects as unknown[]).length, 3);

      const features = await call(base, '/api/features', { cookie: student });
      assert.equal(features.status, 200);
      const flags = features.body.flags as Record<string, boolean>;
      assert.equal(flags.stories, true);
      assert.equal(flags.studyCircle, true);
      assert.ok((features.body.methods as unknown[]).length >= 7);
    });

    await test('practice can be filtered to one subject and uses the chosen method', async () => {
      const english = await call(base, '/api/practice/next?method=practice&subject=english', {
        cookie: student,
      });
      assert.equal(english.status, 200);
      const item = english.body.item as { questionId: string; method: string; subject: string };
      assert.equal(item.method, 'practice');
      const row = server.ctx.db.get(
        'SELECT t.subject FROM questions q JOIN topics t ON t.id = q.topic_id WHERE q.id = ?',
        [item.questionId],
      );
      assert.equal(String(row?.subject), 'english');

      const flashcards = await call(base, '/api/practice/next?method=flashcards&subject=maths', {
        cookie: student,
      });
      const card = flashcards.body.item as { answer: string | null; sessionType: string };
      assert.ok(card.answer, 'flashcards show the answer');
      assert.equal(card.sessionType, 'practice', 'flashcards never confirm mastery');

      const mixed = await call(base, '/api/practice/next?method=mixed', { cookie: student });
      assert.equal(mixed.status, 200);
    });

    await test('correct answers earn coins and the pet shop spends them', async () => {
      const next = await call(base, '/api/practice/next?method=practice&subject=maths', { cookie: student });
      const item = next.body.item as { questionId: string };
      const expected = questionAnswer(server, item.questionId);

      for (let index = 0; index < 5; index += 1) {
        const answered = await call(base, '/api/practice/answer', {
          cookie: student,
          method: 'POST',
          body: {
            attemptId: `attempt-coins-${index}`,
            questionId: item.questionId,
            answer: expected,
            sessionType: 'practice',
            hintsUsed: 0,
            method: 'practice',
          },
        });
        assert.equal(answered.status, 200);
        assert.equal((answered.body.outcome as { correct: boolean }).correct, true);
      }

      const shop = await call(base, '/api/pets', { cookie: student });
      const purse = shop.body as { coins: number; pets: { id: string; price: number }[] };
      assert.equal(purse.coins, 10);

      const cheapest = [...purse.pets].sort((a, b) => a.price - b.price)[0];
      assert.ok(cheapest);
      const bought = await call(base, '/api/pets/buy', {
        cookie: student,
        method: 'POST',
        body: { petId: cheapest.id, nickname: 'Pip' },
      });
      assert.equal(bought.status, 200);
      const after = bought.body as { coins: number; owned: unknown[] };
      assert.equal(after.coins, 0);
      assert.equal(after.owned.length, 1);

      const again = await call(base, '/api/pets/buy', {
        cookie: student,
        method: 'POST',
        body: { petId: cheapest.id },
      });
      assert.equal(again.status, 409, 'no coins, no pet');
    });

    await test('a story can be read and answered for coins', async () => {
      const stories = await call(base, '/api/stories', { cookie: student });
      assert.equal(stories.status, 200);
      const list = stories.body.stories as { id: string }[];
      assert.ok(list.length > 0);
      const first = list[0];
      assert.ok(first);
      const expected = server.ctx.db.get('SELECT answer FROM stories WHERE id = ?', [first.id]);
      const read = await call(base, '/api/stories/read', {
        cookie: student,
        method: 'POST',
        body: { storyId: first.id, answer: String(expected?.answer) },
      });
      assert.equal(read.status, 200);
      assert.equal((read.body as { correct: boolean }).correct, true);
      assert.equal((read.body as { coins: number }).coins, 3);
    });

    await test('a learner can invite five friends and not a sixth', async () => {
      const owner = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Owner', username: 'owner.one', passcode: 'passcode-1', role: 'student', level: 'P6' },
      });
      assert.equal(owner.status, 201);
      const ownerCookie = owner.cookie as string;

      const friends: string[] = [];
      for (let index = 1; index <= 6; index += 1) {
        const made = await call(base, '/api/auth/sign-up', {
          method: 'POST',
          body: {
            displayName: `Friend ${index}`,
            username: `friend.${index}`,
            passcode: 'passcode-1',
            role: 'student',
            level: 'P6',
          },
        });
        assert.equal(made.status, 201);
        friends.push(`friend.${index}`);
      }

      for (let index = 0; index < 5; index += 1) {
        const invited = await call(base, '/api/friends/invite', {
          cookie: ownerCookie,
          method: 'POST',
          body: { username: friends[index] },
        });
        assert.equal(invited.status, 200, `invite ${index + 1} should be allowed`);
      }
      const sixth = await call(base, '/api/friends/invite', {
        cookie: ownerCookie,
        method: 'POST',
        body: { username: friends[5] },
      });
      assert.equal(sixth.status, 409);
      assert.equal((sixth.body as { error: { code: string } }).error.code, 'conflict');
    });

    await test('friends study together in a room and strangers cannot join', async () => {
      const owner = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Room Owner', username: 'room.owner', passcode: 'passcode-1', role: 'student', level: 'P6' },
      });
      const friend = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Room Friend', username: 'room.friend', passcode: 'passcode-1', role: 'student', level: 'P6' },
      });
      const stranger = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Stranger', username: 'room.stranger', passcode: 'passcode-1', role: 'student', level: 'P6' },
      });
      const ownerCookie = owner.cookie as string;
      const friendCookie = friend.cookie as string;
      const strangerCookie = stranger.cookie as string;

      await call(base, '/api/friends/invite', {
        cookie: ownerCookie,
        method: 'POST',
        body: { username: 'room.friend' },
      });
      const pending = await call(base, '/api/friends', { cookie: friendCookie });
      const invite = (pending.body.friends as { id: string; status: string }[])[0];
      assert.ok(invite);
      const accepted = await call(base, `/api/friends/${invite.id}/respond`, {
        cookie: friendCookie,
        method: 'POST',
        body: { accept: true },
      });
      assert.equal(accepted.status, 200);

      const made = await call(base, '/api/circle/rooms', {
        cookie: ownerCookie,
        method: 'POST',
        body: { name: 'Fractions together', subject: 'maths', goal: 'Ten questions each' },
      });
      assert.equal(made.status, 201);
      const code = (made.body.room as { code: string }).code;
      assert.ok(code);

      const joined = await call(base, '/api/circle/join', {
        cookie: friendCookie,
        method: 'POST',
        body: { code },
      });
      assert.equal(joined.status, 200);

      const refused = await call(base, '/api/circle/join', {
        cookie: strangerCookie,
        method: 'POST',
        body: { code },
      });
      assert.equal(refused.status, 403, 'only friends can join a room');

      const rooms = await call(base, '/api/circle/rooms', { cookie: ownerCookie });
      const room = (rooms.body.rooms as { id: string; members: number }[])[0];
      assert.ok(room);
      assert.equal(room.members, 2);

      const posted = await call(base, `/api/circle/rooms/${room.id}/messages`, {
        cookie: friendCookie,
        method: 'POST',
        body: { body: 'Starting now.' },
      });
      assert.equal(posted.status, 200);
      assert.equal((posted.body.messages as unknown[]).length, 1);
    });

    await test('the role lock keeps students as students and lets parents teach', async () => {
      const child = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Locked Learner', username: 'locked.learner', passcode: 'passcode-1', role: 'student', level: 'P5' },
      });
      const childCookie = child.cookie as string;
      const refused = await call(base, '/api/me/role', {
        cookie: childCookie,
        method: 'POST',
        body: { role: 'teacher' },
      });
      assert.equal(refused.status, 403, 'a student cannot change role');
      assert.equal((refused.body as { error: { code: string } }).error.code, 'forbidden');

      const grownUp = await call(base, '/api/auth/sign-up', {
        method: 'POST',
        body: { displayName: 'Both Roles', username: 'both.roles', passcode: 'passcode-1', role: 'parent' },
      });
      const grownCookie = grownUp.cookie as string;
      const toTeacher = await call(base, '/api/me/role', {
        cookie: grownCookie,
        method: 'POST',
        body: { role: 'teacher' },
      });
      assert.equal(toTeacher.status, 200);
      assert.equal((toTeacher.body as { isTeacher: boolean }).isTeacher, true);

      const toParent = await call(base, '/api/me/role', {
        cookie: grownCookie,
        method: 'POST',
        body: { role: 'parent' },
      });
      assert.equal((toParent.body as { isTeacher: boolean }).isTeacher, false);

      const toAdmin = await call(base, '/api/me/role', {
        cookie: grownCookie,
        method: 'POST',
        body: { role: 'admin' },
      });
      assert.equal(toAdmin.status, 403, 'a parent cannot make themselves an admin');

      // An admin can view the app as a student and still switch back.
      const asStudent = await call(base, '/api/me/role', {
        cookie: admin,
        method: 'POST',
        body: { role: 'student' },
      });
      assert.equal(asStudent.status, 200);
      assert.equal((asStudent.body as { role: string }).role, 'student');
      const backToAdmin = await call(base, '/api/me/role', {
        cookie: admin,
        method: 'POST',
        body: { role: 'admin' },
      });
      assert.equal(backToAdmin.status, 200);
      assert.equal((backToAdmin.body as { role: string }).role, 'admin');
    });

    await test('only the two school addresses can sign in or be made admin', async () => {
      const good = await call(base, '/api/auth/admin-sign-in', {
        method: 'POST',
        body: { email: 'somanipoojasg@gmail.com', passcode: 'medhora-admin-1' },
      });
      assert.equal(good.status, 200);
      assert.equal((good.body.user as { role: string }).role, 'admin');

      const other = await call(base, '/api/auth/admin-sign-in', {
        method: 'POST',
        body: { email: 'someone.else@gmail.com', passcode: 'medhora-admin-1' },
      });
      assert.equal(other.status, 401);

      const promote = await call(base, `/api/admin/users/${userIdOf(server, 'room.friend')}/role`, {
        cookie: admin,
        method: 'POST',
        body: { role: 'admin' },
      });
      assert.equal(promote.status, 403, 'no other account can become an admin');
    });

    await test('updates reach the right people and teachers can post', async () => {
      const forStudents = await call(base, '/api/updates', { cookie: student });
      const studentTitles = (forStudents.body.updates as { audience: string }[]).map((entry) => entry.audience);
      assert.ok(studentTitles.includes('students'));
      assert.ok(!studentTitles.includes('teachers'));

      const posted = await call(base, '/api/updates', {
        cookie: teacher,
        method: 'POST',
        body: { title: 'Bring your folder', body: 'We will file the practice sheets.', audience: 'teachers', kind: 'upcoming' },
      });
      assert.equal(posted.status, 201);

      const parentSees = await call(base, '/api/updates', { cookie: parent });
      assert.ok(!(parentSees.body.updates as { title: string }[]).some((entry) => entry.title === 'Bring your folder'));

      const teacherSees = await call(base, '/api/updates', { cookie: teacher });
      assert.ok((teacherSees.body.updates as { title: string }[]).some((entry) => entry.title === 'Bring your folder'));

      const learnerCannotPost = await call(base, '/api/updates', {
        cookie: student,
        method: 'POST',
        body: { title: 'Hello', body: 'Hello there', audience: 'all', kind: 'update' },
      });
      assert.equal(learnerCannotPost.status, 403);
    });

    await test('a donation is recorded and shows in the total', async () => {
      const before = await call(base, '/api/donations', { cookie: student });
      const startTotal = (before.body.summary as { totalCents: number }).totalCents;

      const given = await call(base, '/api/donations', {
        cookie: parent,
        method: 'POST',
        body: { name: 'A Supporter', amountCents: 2500, message: 'For the video lessons' },
      });
      assert.equal(given.status, 201);
      const reference = (given.body as { reference: string }).reference;
      assert.match(reference, /^MED-/);

      const after = await call(base, '/api/donations', { cookie: student });
      const total = (after.body.summary as { totalCents: number }).totalCents;
      assert.equal(total, startTotal + 2500);
      assert.equal(countRows(server, 'donations', 'reference', reference), 1);

      const tooSmall = await call(base, '/api/donations', {
        cookie: parent,
        method: 'POST',
        body: { name: 'A Supporter', amountCents: 10 },
      });
      assert.equal(tooSmall.status, 400);
    });

    await test('a teacher adds a learner to the class and sees practice activity only', async () => {
      const added = await call(base, '/api/teacher/class', {
        cookie: teacher,
        method: 'POST',
        body: { code: 'FROG-2468' },
      });
      assert.equal(added.status, 200);
      const members = added.body.members as { studentId: string; attempts: number }[];
      assert.ok(
        members.some((member) => member.studentId === studentIdOf(server, 'student.demo')),
        'the learner with that code is in the class',
      );

      const refused = await call(base, '/api/teacher/class', { cookie: student });
      assert.equal(refused.status, 403, 'learners do not see the class list');
    });

    await test('the tutor stays behind its own permission', async () => {
      const next = await call(base, '/api/practice/next?method=practice&subject=maths', { cookie: student });
      const item = next.body.item as { questionId: string };
      const reply = await call(base, '/api/tutor/ask', {
        cookie: student,
        method: 'POST',
        body: { questionId: item.questionId, message: 'I am stuck, my name is Sam' },
      });
      assert.equal(reply.status, 200);
      const prompt = server.ctx.db.get(
        'SELECT prompt FROM tutor_exchanges WHERE student_id = ? ORDER BY at DESC LIMIT 1',
        [studentIdOf(server, 'student.two')],
      );
      assert.ok(!String(prompt?.prompt).toLowerCase().includes('sam'), 'names are stripped before logging');
    });
  } finally {
    await server.close();
  }
});
