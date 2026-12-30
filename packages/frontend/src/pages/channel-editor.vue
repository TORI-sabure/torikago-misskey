<!--
SPDX-FileCopyrightText: syuilo and misskey-project
SPDX-License-Identifier: AGPL-3.0-only
-->

<template>
<PageWithHeader :actions="headerActions" :tabs="headerTabs">
	<div class="_spacer" style="--MI_SPACER-w: 700px;">
		<div v-if="channelId == null || channel != null" class="_gaps_m">
			<MkInput v-model="name">
				<template #label>{{ i18n.ts.name }}</template>
			</MkInput>

			<MkTextarea v-model="description" mfmAutocomplete :mfmPreview="true">
				<template #label>{{ i18n.ts.description }}</template>
			</MkTextarea>

			<MkColorInput v-model="color">
				<template #label>{{ i18n.ts.color }}</template>
			</MkColorInput>

			<MkSwitch v-model="isSensitive">
				<template #label>{{ i18n.ts.sensitive }}</template>
			</MkSwitch>

			<MkSwitch v-model="allowRenoteToExternal" :disabled="isPrivate">
				<template #label>{{ i18n.ts._channel.allowRenoteToExternal }}</template>
				<template v-if="isPrivate" #caption>{{ i18n.ts._channel.allowRenoteToExternalPrivateNote }}</template>
			</MkSwitch>

			<MkSwitch v-model="isPrivate">
				<template #label>{{ i18n.ts._channel.isPrivate }}</template>
				<template #caption>{{ i18n.ts._channel.isPrivateDescription }}</template>
			</MkSwitch>
			<MkSwitch v-model="callEnabled">
				<template #label>{{ i18n.ts._channel.callEnabled }}</template>
			</MkSwitch>
			<MkSwitch v-model="callFollowersOnly" :disabled="!callEnabled">
				<template #label>{{ i18n.ts._channel.callFollowersOnly }}</template>
				<template #caption>{{ i18n.ts._channel.callFollowersOnlyDescription }}</template>
			</MkSwitch>
			<MkInfo v-if="channel && callEnabled && !channel.callAvailable" warn>{{ i18n.ts._channel.callDisabledByServer }}</MkInfo>

			<div>
				<MkButton v-if="bannerId == null" @click="setBannerImage"><i class="ti ti-plus"></i> {{ i18n.ts._channel.setBanner }}</MkButton>
				<div v-else-if="bannerUrl">
					<img :src="bannerUrl" style="width: 100%;"/>
					<MkButton @click="removeBannerImage()"><i class="ti ti-trash"></i> {{ i18n.ts._channel.removeBanner }}</MkButton>
				</div>
			</div>

			<MkFolder :defaultOpen="true">
				<template #label>{{ i18n.ts.pinnedNotes }}</template>

				<div class="_gaps">
					<MkButton primary rounded @click="addPinnedNote()"><i class="ti ti-plus"></i></MkButton>

					<MkDraggable
						:modelValue="pinnedNoteIds.map(id => ({ id }))"
						direction="vertical"
						manualDragStart
						@update:modelValue="v => pinnedNoteIds = v.map(x => x.id)"
					>
						<template #default="{ item, dragStart }">
							<div :class="$style.pinnedNote">
								<button class="_button" :class="$style.pinnedNoteHandle" tabindex="-1" :draggable="true" @dragstart.stop="dragStart"><i class="ti ti-menu"></i></button>
								{{ item.id }}
								<button class="_button" :class="$style.pinnedNoteRemove" @click="removePinnedNote(item.id)"><i class="ti ti-x"></i></button>
							</div>
						</template>
					</MkDraggable>
				</div>
			</MkFolder>

			<MkFolder v-if="channelId">
				<template #icon><i class="ti ti-link"></i></template>
				<template #label>{{ i18n.ts._channel.inviteLinks }}</template>
				<div class="_gaps">
					<MkInfo v-if="!isPrivate">{{ i18n.ts._channel.inviteNotPrivate }}</MkInfo>
					<MkSelect v-model="inviteExpiry" :items="inviteExpiryItems">
						<template #label>{{ i18n.ts._channel.inviteExpiry }}</template>
					</MkSelect>
					<MkButton @click="createInvitation()"><i class="ti ti-plus"></i> {{ i18n.ts._channel.inviteCreate }}</MkButton>
					<div v-for="invitation in invitations" :key="invitation.id" :class="$style.inviteItem">
						<code :class="$style.inviteUrl">{{ inviteUrl(invitation.code) }}</code>
						<span>{{ invitation.expiresAt ? new Date(invitation.expiresAt).toLocaleString() : i18n.ts._channel.expiryNever }}</span>
						<MkButton @click="copyInvitation(invitation.code)"><i class="ti ti-copy"></i></MkButton>
						<MkButton danger @click="deleteInvitation(invitation.id)"><i class="ti ti-trash"></i></MkButton>
					</div>
					<p v-if="invitations.length === 0" class="_nothing">{{ i18n.ts._channel.inviteEmpty }}</p>
				</div>
			</MkFolder>

			<MkFolder v-if="channelId">
				<template #icon><i class="ti ti-user-cancel"></i></template>
				<template #label>{{ i18n.ts._channel.blacklist }}</template>

				<div class="_gaps">
					<MkInfo>{{ i18n.ts._channel.blacklistDescription }}</MkInfo>
					<div v-for="user in blacklistUsers" :key="user.id" :class="$style.blacklistItem">
						<MkAvatar :user="user" :decorations="[]" :link="false" style="width: 28px; height: 28px;"/>
						<MkUserName :user="user" :class="$style.blacklistName"/>
						<MkButton @click="removeBlacklist(user.id)"><i class="ti ti-x"></i> {{ i18n.ts._channel.blacklistRemove }}</MkButton>
					</div>
					<p v-if="blacklistUsers.length === 0" class="_nothing">{{ i18n.ts._channel.blacklistEmpty }}</p>
					<MkButton @click="addBlacklist()"><i class="ti ti-plus"></i> {{ i18n.ts._channel.blacklistAddUser }}</MkButton>
				</div>
			</MkFolder>

			<div class="_buttons">
				<MkButton primary @click="save()"><i class="ti ti-device-floppy"></i> {{ channelId ? i18n.ts.save : i18n.ts.create }}</MkButton>
				<MkButton v-if="channelId" danger @click="archive()"><i class="ti ti-trash"></i> {{ i18n.ts.archive }}</MkButton>
			</div>
		</div>
	</div>
</PageWithHeader>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import * as Misskey from 'misskey-js';
import MkButton from '@/components/MkButton.vue';
import MkInput from '@/components/MkInput.vue';
import MkColorInput from '@/components/MkColorInput.vue';
import { selectFile } from '@/utility/drive.js';
import * as os from '@/os.js';
import { misskeyApi } from '@/utility/misskey-api.js';
import { definePage } from '@/page.js';
import { i18n } from '@/i18n.js';
import MkFolder from '@/components/MkFolder.vue';
import MkSwitch from '@/components/MkSwitch.vue';
import MkInfo from '@/components/MkInfo.vue';
import MkTextarea from '@/components/MkTextarea.vue';
import MkSelect from '@/components/MkSelect.vue';
import { url } from '@@/js/config.js';
import { copyToClipboard } from '@/utility/copy-to-clipboard.js';
import MkDraggable from '@/components/MkDraggable.vue';
import MkAvatar from '@/components/global/MkAvatar.vue';
import MkUserName from '@/components/global/MkUserName.vue';
import { useRouter } from '@/router.js';

const router = useRouter();

const props = defineProps<{
	channelId?: string;
}>();

const channel = ref<Misskey.entities.Channel | null>(null);
const name = ref<string>('');
const description = ref<string | null>(null);
const bannerUrl = ref<string | null>(null);
const bannerId = ref<string | null>(null);
const color = ref('#000000');
const isSensitive = ref(false);
const allowRenoteToExternal = ref(true);
const callEnabled = ref(true);
const callFollowersOnly = ref(true);
const isPrivate = ref(false);
// 非公開チャンネルでは、チャンネル外へのリノートを禁止する
watch(isPrivate, (value) => {
	if (value) allowRenoteToExternal.value = false;
});

// 招待リンクの有効期限 (分)。never は無期限
const inviteExpiry = ref('7200');
const inviteExpiryItems = [
	{ value: '10', label: i18n.ts._channel.expiry10m },
	{ value: '60', label: i18n.ts._channel.expiry1h },
	{ value: '1440', label: i18n.ts._channel.expiry1d },
	{ value: '7200', label: i18n.ts._channel.expiry5d },
	{ value: '43200', label: i18n.ts._channel.expiry30d },
	{ value: 'never', label: i18n.ts._channel.expiryNever },
];
const invitations = ref<{ id: string; code: string; createdAt: string; expiresAt: string | null }[]>([]);
const pinnedNoteIds = ref<Misskey.entities.Note['id'][]>([]);

watch(() => bannerId.value, async () => {
	if (bannerId.value == null) {
		bannerUrl.value = null;
	} else {
		bannerUrl.value = (await misskeyApi('drive/files/show', {
			fileId: bannerId.value,
		})).url;
	}
});

async function fetchChannel() {
	if (props.channelId == null) return;

	const result = await misskeyApi('channels/show', {
		channelId: props.channelId,
	});

	name.value = result.name;
	description.value = result.description;
	bannerId.value = result.bannerId;
	bannerUrl.value = result.bannerUrl;
	isSensitive.value = result.isSensitive;
	pinnedNoteIds.value = result.pinnedNoteIds;
	color.value = result.color;
	allowRenoteToExternal.value = result.allowRenoteToExternal;
	callEnabled.value = result.callEnabled;
	callFollowersOnly.value = result.callFollowersOnly;
	isPrivate.value = result.isPrivate;
	loadInvitations();

	channel.value = result;
	loadBlacklist();
}

fetchChannel();

async function addPinnedNote() {
	const { canceled, result: value } = await os.inputText({
		title: i18n.ts.noteIdOrUrl,
	});
	if (canceled || value == null) return;
	const fromUrl = value.includes('/') ? value.split('/').pop() : null;
	const note = await os.apiWithDialog('notes/show', {
		noteId: fromUrl ?? value,
	});
	pinnedNoteIds.value.unshift(note.id);
}

function removePinnedNote(id: string) {
	pinnedNoteIds.value = pinnedNoteIds.value.filter(x => x !== id);
}

const blacklistUsers = ref<Misskey.entities.UserLite[]>([]);

async function loadBlacklist() {
	if (props.channelId == null) return;
	const { users } = await misskeyApi('channels/blacklist/list', { channelId: props.channelId }).catch(() => ({ users: [] }));
	blacklistUsers.value = users;
}

async function addBlacklist() {
	if (props.channelId == null) return;
	const user = await os.selectUser({ includeSelf: false });
	await os.apiWithDialog('channels/blacklist/add', { channelId: props.channelId, userId: user.id });
	await loadBlacklist();
}

async function removeBlacklist(userId: string) {
	if (props.channelId == null) return;
	await os.apiWithDialog('channels/blacklist/remove', { channelId: props.channelId, userId });
	await loadBlacklist();
}

async function loadInvitations() {
	if (props.channelId == null) return;
	invitations.value = await misskeyApi('channels/invitations/list', { channelId: props.channelId }).catch(() => []);
}

function inviteUrl(code: string): string {
	return `${url}/channels/${props.channelId}?invite=${code}`;
}

async function createInvitation() {
	if (props.channelId == null) return;
	await os.apiWithDialog('channels/invitations/create', {
		channelId: props.channelId,
		expiresInMinutes: inviteExpiry.value === 'never' ? null : Number(inviteExpiry.value),
	});
	loadInvitations();
}

function copyInvitation(code: string) {
	copyToClipboard(inviteUrl(code));
}

async function deleteInvitation(id: string) {
	const { canceled } = await os.confirm({ type: 'warning', text: i18n.ts.deleteConfirm });
	if (canceled) return;
	await os.apiWithDialog('channels/invitations/delete', { id });
	loadInvitations();
}

function save() {
	const params = {
		name: name.value,
		description: description.value,
		bannerId: bannerId.value,
		color: color.value,
		isSensitive: isSensitive.value,
		allowRenoteToExternal: allowRenoteToExternal.value,
		callEnabled: callEnabled.value,
		callFollowersOnly: callFollowersOnly.value,
		isPrivate: isPrivate.value,
	} satisfies Misskey.entities.ChannelsCreateRequest;

	if (props.channelId != null) {
		os.apiWithDialog('channels/update', {
			...params,
			channelId: props.channelId,
			pinnedNoteIds: pinnedNoteIds.value,
		});
	} else {
		os.apiWithDialog('channels/create', params).then(created => {
			router.push('/channels/:channelId', {
				params: {
					channelId: created.id,
				},
			});
		});
	}
}

async function archive() {
	if (props.channelId == null) return;

	const { canceled } = await os.confirm({
		type: 'warning',
		title: i18n.tsx.channelArchiveConfirmTitle({ name: name.value }),
		text: i18n.ts.channelArchiveConfirmDescription,
	});
	if (canceled) return;

	misskeyApi('channels/update', {
		channelId: props.channelId,
		isArchived: true,
	}).then(() => {
		os.success();
	});
}

function setBannerImage(evt: PointerEvent) {
	selectFile({
		anchorElement: evt.currentTarget ?? evt.target,
		multiple: false,
	}).then(file => {
		bannerId.value = file.id;
	});
}

function removeBannerImage() {
	bannerId.value = null;
}

const headerActions = computed(() => []);

const headerTabs = computed(() => []);

definePage(() => ({
	title: props.channelId ? i18n.ts._channel.edit : i18n.ts._channel.create,
	icon: 'ti ti-device-tv',
}));
</script>

<style lang="scss" module>
.inviteItem {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	padding: 8px 0;
	border-bottom: solid 0.5px var(--MI_THEME-divider);
}

.inviteUrl {
	flex: 1;
	min-width: 0;
	overflow-wrap: anywhere;
	font-size: 0.9em;
}

.blacklistItem {
	display: flex;
	align-items: center;
	gap: var(--MI-marginHalf);
}

.blacklistName {
	flex: 1;
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.pinnedNote {
	position: relative;
	display: block;
	line-height: 2.85rem;
	text-overflow: ellipsis;
	overflow: hidden;
	white-space: nowrap;
	color: var(--MI_THEME-navFg);
}

.pinnedNoteRemove {
	position: absolute;
	z-index: 10000;
	width: 32px;
	height: 32px;
	color: #ff2a2a;
	right: 8px;
	opacity: 0.8;
}

.pinnedNoteHandle {
	cursor: move;
	width: 32px;
	height: 32px;
	margin: 0 8px;
	opacity: 0.5;
}
</style>
