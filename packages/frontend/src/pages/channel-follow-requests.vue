<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions" :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 800px;">
		<div class="_gaps">
			<MkInfo>{{ i18n.ts._channel.followRequestsDescription }}</MkInfo>
			<MkPagination :paginator="paginator">
				<template #empty><MkResult type="empty" :text="i18n.ts._channel.noFollowRequests"/></template>
				<template #default="{items}">
					<div class="mk-channel-follow-requests _gaps">
						<div v-for="req in items" :key="req.id" class="user _panel">
							<MkAvatar class="avatar" :user="req.follower" indicator link preview/>
							<div class="body">
								<div class="name">
									<MkA v-user-preview="req.follower.id" class="name" :to="userPage(req.follower)"><MkUserName :user="req.follower"/></MkA>
									<p class="acct">@{{ acct(req.follower) }}</p>
								</div>
								<div class="commands">
									<MkButton class="command" rounded primary @click="accept(req.follower)"><i class="ti ti-check"></i> {{ i18n.ts.accept }}</MkButton>
									<MkButton class="command" rounded danger @click="reject(req.follower)"><i class="ti ti-x"></i> {{ i18n.ts.reject }}</MkButton>
								</div>
							</div>
						</div>
					</div>
				</template>
			</MkPagination>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import * as Misskey from 'misskey-js';
import { computed, markRaw, watch } from 'vue';
import MkPagination from '@/components/MkPagination.vue';
import MkButton from '@/components/MkButton.vue';
import { userPage, acct } from '@@/js/user.js';
import * as os from '@/os.js';
import { i18n } from '@/i18n.js';
import { definePage } from '@/page.js';
import { Paginator } from '@/utility/paginator.js';

const props = defineProps<{
	channelId: string;
}>();

const paginator = markRaw(new Paginator('channels/follow-requests/list', {
	limit: 10,
	computedParams: computed(() => ({
		channelId: props.channelId,
	})),
}));

watch(() => props.channelId, () => {
	paginator.reload();
});

function accept(user: Misskey.entities.UserLite) {
	os.apiWithDialog('channels/follow-requests/accept', {
		channelId: props.channelId,
		userId: user.id,
	}).then(() => {
		paginator.reload();
	});
}

async function reject(user: Misskey.entities.UserLite) {
	const { canceled } = await os.confirm({
		type: 'question',
		text: i18n.tsx.rejectFollowRequestConfirm({ name: user.name || user.username }),
	});

	if (canceled) return;

	await os.apiWithDialog('channels/follow-requests/reject', {
		channelId: props.channelId,
		userId: user.id,
	}).then(() => {
		paginator.reload();
	});
}

const headerActions = computed(() => []);

const headerTabs = computed(() => []);

definePage(() => ({
	title: i18n.ts._channel.followRequests,
	icon: 'ti ti-user-plus',
}));
</script>

<style lang="scss" scoped>
.mk-channel-follow-requests {
	> .user {
		display: flex;
		padding: 16px;

		> .avatar {
			display: block;
			flex-shrink: 0;
			margin: 0 12px 0 0;
			width: 42px;
			height: 42px;
			border-radius: 8px;
		}

		> .body {
			display: flex;
			width: calc(100% - 54px);
			position: relative;
			flex-wrap: wrap;
			gap: 8px;

			> .name {
				flex: 1 1 50%;

				> .name,
				> .acct {
					display: block;
					white-space: nowrap;
					text-overflow: ellipsis;
					overflow: hidden;
					margin: 0;
				}

				> .name {
					line-height: 24px;
				}

				> .acct {
					line-height: 16px;
					opacity: 0.7;
				}
			}

			> .commands {
				display: flex;
				gap: 8px;
			}
		}
	}
}
</style>
