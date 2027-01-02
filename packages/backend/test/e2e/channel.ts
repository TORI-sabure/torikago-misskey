/*
 * SPDX-FileCopyrightText: syuilo and misskey-project
 * SPDX-License-Identifier: AGPL-3.0-only
 */

process.env.NODE_ENV = 'test';

import * as assert from 'assert';
import { describe, beforeAll, test } from 'vitest';
import { api, castAsError, post, signup } from '../utils.js';
import type * as misskey from 'misskey-js';

describe('Channel', () => {
	let alice: misskey.entities.SignupResponse;
	beforeAll(async () => {
		alice = await signup({ username: 'alice' });
	});

	describe('Pinned notes', () => {
		let channelId: string;

		beforeAll(async () => {
			const created = await api('channels/create', { name: 'pinned-notes-test-channel' }, alice);
			assert.strictEqual(created.status, 200);
			channelId = created.body.id;
		});

		test('shows pinned notes in the order saved by the owner', async () => {
			const first = await post(alice, { channelId, text: 'First note' });
			const second = await post(alice, { channelId, text: 'Second note' });
			const pinnedNoteIds = [second.id, first.id];
			const updated = await api('channels/update', { channelId, pinnedNoteIds }, alice);
			assert.strictEqual(updated.status, 200);

			const shown = await api('channels/show', { channelId });
			assert.strictEqual(shown.status, 200);
			assert.deepStrictEqual(shown.body.pinnedNoteIds, pinnedNoteIds);
			assert.deepStrictEqual(shown.body.pinnedNotes?.map(note => note.id), pinnedNoteIds);
		});

		test('rejects pin changes from other users', async () => {
			const bob = await signup({ username: 'bob' });
			const updated = await api('channels/update', { channelId, pinnedNoteIds: [] }, bob);

			assert.strictEqual(updated.status, 400);
			assert.strictEqual(castAsError(updated.body).error.code, 'ACCESS_DENIED');
		});
	});

	describe('Follow', () => {
		let channel: misskey.entities.ChannelsCreateResponse;

		beforeAll(async () => {
			const res = await api('channels/create', { name: 'follow-test-channel' }, alice);
			channel = res.body;
		});

		test('作成者はチャンネル作成時に自動でフォローされている', async () => {
			const res = await api('channels/show', { channelId: channel.id }, alice);
			assert.strictEqual(res.status, 200);
			assert.strictEqual(res.body.isFollowing, true);
		});

		test('フォローしているチャンネルを再度フォローするとALREADY_FOLLOWINGエラーになる', async () => {
			const carol = await signup({ username: 'carol_follow' });

			const res1 = await api('channels/follow', { channelId: channel.id }, carol);
			assert.strictEqual(res1.status, 204);

			const res2 = await api('channels/follow', { channelId: channel.id }, carol);
			assert.strictEqual(res2.status, 400);
			assert.strictEqual(castAsError(res2.body as any).error.code, 'ALREADY_FOLLOWING');
		});
	});

	describe('Follow approval', () => {
		test('フォロー承認制のチャンネルへのフォローはリクエストになり、管理者が承認するとフォローされる', async () => {
			const owner = await signup({ username: 'approval_owner' });
			const requester = await signup({ username: 'approval_requester' });
			const created = await api('channels/create', { name: 'approval-channel', followApprovalRequired: true }, owner);
			assert.strictEqual(created.status, 200);
			const channelId = created.body.id;

			const req = await api('channels/follow', { channelId }, requester);
			assert.strictEqual(req.status, 204);

			const shown = await api('channels/show', { channelId }, requester);
			assert.strictEqual(shown.body.isFollowing, false);
			assert.strictEqual(shown.body.isFollowRequested, true);

			const list = await api('channels/follow-requests/list', { channelId }, owner);
			assert.strictEqual(list.status, 200);
			assert.strictEqual(list.body.length, 1);
			assert.strictEqual(list.body[0].follower.id, requester.id);

			const accepted = await api('channels/follow-requests/accept', { channelId, userId: requester.id }, owner);
			assert.strictEqual(accepted.status, 204);

			const after = await api('channels/show', { channelId }, requester);
			assert.strictEqual(after.body.isFollowing, true);
			assert.strictEqual(after.body.isFollowRequested, false);
		});

		test('フォロワー限定のチャンネルのノートは、フォローしていないユーザーには表示されない', async () => {
			const owner = await signup({ username: 'notes_owner' });
			const outsider = await signup({ username: 'notes_outsider' });
			const created = await api('channels/create', { name: 'followers-only-channel', notesFollowersOnly: true }, owner);
			const channelId = created.body.id;

			const note = await post(owner, { text: 'followers only', channelId });

			const asOutsider = await api('notes/show', { noteId: note.id }, outsider);
			assert.notStrictEqual(asOutsider.status, 200);
			assert.strictEqual(castAsError(asOutsider.body as any).error.code, 'NO_SUCH_NOTE');

			const asOwner = await api('notes/show', { noteId: note.id }, owner);
			assert.strictEqual(asOwner.status, 200);
		});
	});

	describe('Blacklist', () => {
		test('ブラックリストに入れると、フォローが解除され、そのチャンネルのノートも見えなくなる', async () => {
			const owner = await signup({ username: 'blacklist_owner' });
			const member = await signup({ username: 'blacklist_member' });
			const created = await api('channels/create', { name: 'blacklist-channel' }, owner);
			const channelId = created.body.id;

			const follow = await api('channels/follow', { channelId }, member);
			assert.strictEqual(follow.status, 204);

			const note = await post(owner, { text: 'hello blacklist', channelId });
			const beforeBan = await api('notes/show', { noteId: note.id }, member);
			assert.strictEqual(beforeBan.status, 200);

			const banned = await api('channels/blacklist/add', { channelId, userId: member.id }, owner);
			assert.strictEqual(banned.status, 204);

			const shown = await api('channels/show', { channelId }, member);
			assert.strictEqual(castAsError(shown.body as any).error.code, 'BLACKLISTED');

			const afterBan = await api('notes/show', { noteId: note.id }, member);
			assert.notStrictEqual(afterBan.status, 200);
			assert.strictEqual(castAsError(afterBan.body as any).error.code, 'NO_SUCH_NOTE');
		});

		test('フォロー申請後にブラックリストに入れると、申請は消え、再度の申請も作られない', async () => {
			const owner = await signup({ username: 'bl_appr_owner' });
			const requester = await signup({ username: 'bl_appr_req' });
			const created = await api('channels/create', { name: 'blacklist-approval-channel', followApprovalRequired: true }, owner);
			const channelId = created.body.id;

			const req = await api('channels/follow', { channelId }, requester);
			assert.strictEqual(req.status, 204);

			const banned = await api('channels/blacklist/add', { channelId, userId: requester.id }, owner);
			assert.strictEqual(banned.status, 204);

			const list = await api('channels/follow-requests/list', { channelId }, owner);
			assert.strictEqual(list.body.some((x: any) => x.follower.id === requester.id), false);

			// ブラックリストの相手には、承認制のチャンネルでは申請が届いたように見せるが、申請は作られない
			const again = await api('channels/follow', { channelId }, requester);
			assert.strictEqual(again.status, 204);
			const listAgain = await api('channels/follow-requests/list', { channelId }, owner);
			assert.strictEqual(listAgain.body.some((x: any) => x.follower.id === requester.id), false);
		});
	});

	describe('Searchable', () => {
		test('見つけやすくしないチャンネルは、検索に出ない', async () => {
			const owner = await signup({ username: 'searchable_owner' });
			const created = await api('channels/create', { name: 'hidden-search-channel', isSearchable: false }, owner);
			const channelId = created.body.id;

			const res = await api('channels/search', { query: 'hidden-search-channel' }, owner);
			assert.strictEqual(res.status, 200);
			assert.strictEqual(res.body.some((x: any) => x.id === channelId), false);
		});
	});

	describe('Follow approval with user block', () => {
		test('チャンネル管理者がユーザーブロックしている相手には、申請済みに見えるが申請は作られない', async () => {
			const owner = await signup({ username: 'ublk_owner' });
			const requester = await signup({ username: 'ublk_req' });
			const created = await api('channels/create', { name: 'user-block-approval', followApprovalRequired: true }, owner);
			const channelId = created.body.id;

			const blocked = await api('blocking/create', { userId: requester.id }, owner);
			assert.strictEqual(blocked.status, 200);

			const res = await api('channels/follow', { channelId }, requester);
			assert.strictEqual(res.status, 204);

			const shown = await api('channels/show', { channelId }, requester);
			assert.strictEqual(shown.status, 200);
			assert.strictEqual(shown.body.isFollowRequested, true);

			const list = await api('channels/follow-requests/list', { channelId }, owner);
			assert.strictEqual(list.body.length, 0);
		});
	});

	describe('Unfollow by owner', () => {
		test('チャンネル管理者はフォロー解除できない', async () => {
			const owner = await signup({ username: 'owner_unfollow' });
			const created = await api('channels/create', { name: 'owner-unfollow-channel' }, owner);
			const channelId = created.body.id;

			const res = await api('channels/unfollow', { channelId }, owner);
			assert.strictEqual(res.status, 400);
			assert.strictEqual(castAsError(res.body as any).error.code, 'OWNER_CANNOT_UNFOLLOW');
		});
	});
});
