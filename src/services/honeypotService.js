import { PermissionFlagsBits } from 'discord.js';

import { getHoneypotKey } from '../utils/database/keys.js';
import { logModerationAction } from '../utils/moderation.js';
import { logger } from '../utils/logger.js';

const MESSAGE_DELETE_SECONDS = 7 * 24 * 60 * 60;
const configCache = new Map();
const processingMembers = new Set();

const DEFAULT_CONFIG = Object.freeze({
    enabled: false,
    channelId: null,
    immuneRoleId: null,
});

function normalizeConfig(raw) {
    const value = raw && typeof raw === 'object' ? raw : {};
    const channelId = typeof value.channelId === 'string' ? value.channelId : null;
    const immuneRoleId = typeof value.immuneRoleId === 'string' ? value.immuneRoleId : null;

    return {
        enabled: Boolean(value.enabled && channelId && immuneRoleId),
        channelId,
        immuneRoleId,
    };
}

export async function getHoneypotConfig(client, guildId) {
    if (configCache.has(guildId)) {
        return configCache.get(guildId);
    }

    if (!client?.db || typeof client.db.get !== 'function') {
        return { ...DEFAULT_CONFIG };
    }

    try {
        const raw = await client.db.get(getHoneypotKey(guildId), DEFAULT_CONFIG);
        const config = normalizeConfig(raw);
        configCache.set(guildId, config);
        return config;
    } catch (error) {
        logger.error('Failed to load honeypot configuration for guild ' + guildId + ':', error);
        return { ...DEFAULT_CONFIG };
    }
}

export async function saveHoneypotConfig(client, guildId, channelId, immuneRoleId) {
    if (!client?.db || typeof client.db.set !== 'function') {
        return false;
    }

    const config = {
        enabled: true,
        channelId,
        immuneRoleId,
    };

    try {
        const saved = await client.db.set(getHoneypotKey(guildId), config);
        if (saved === false) {
            return false;
        }

        configCache.set(guildId, config);
        return true;
    } catch (error) {
        logger.error('Failed to save honeypot configuration for guild ' + guildId + ':', error);
        return false;
    }
}

export async function handleHoneypotMessage(message, client) {
    if (!message?.guild || message.author?.bot || message.webhookId) {
        return false;
    }

    const guild = message.guild;
    const config = await getHoneypotConfig(client, guild.id);

    if (!config.enabled || message.channel?.id !== config.channelId) {
        return false;
    }

    const memberKey = guild.id + ':' + message.author.id;
    if (processingMembers.has(memberKey)) {
        return true;
    }

    let member = message.member;
    if (!member) {
        member = await guild.members.fetch(message.author.id).catch(() => null);
    }

    if (!member) {
        logger.warn('Honeypot message matched, but the member could not be fetched in guild ' + guild.id);
        return true;
    }

    const isServerOwner = guild.ownerId === member.id;
    const isAdministrator = member.permissions?.has(PermissionFlagsBits.Administrator) ?? false;
    const hasImmuneRole = Boolean(
        config.immuneRoleId && member.roles?.cache?.has(config.immuneRoleId),
    );

    if (isServerOwner || isAdministrator || hasImmuneRole) {
        return true;
    }

    processingMembers.add(memberKey);

    try {
        const botMember = guild.members.me
            ?? await guild.members.fetch(client.user.id).catch(() => null);

        if (!botMember?.permissions.has(PermissionFlagsBits.BanMembers)) {
            logger.error('Honeypot triggered in guild ' + guild.id + ', but the bot lacks the Ban Members permission.');
            return true;
        }

        if (!member.bannable) {
            logger.warn('Honeypot detected ' + member.user.tag + ' in guild ' + guild.id + ', but role hierarchy prevents a softban.');
            await message.delete().catch(() => {});
            return true;
        }

        const reason = 'Honeypot trigger: message sent in #' + message.channel.name;

        // Temporarily ban and immediately unban. Discord removes the selected
        // member's messages from the previous seven days during the ban step.
        await guild.bans.create(member.id, {
            deleteMessageSeconds: MESSAGE_DELETE_SECONDS,
            reason,
        });

        try {
            await guild.bans.remove(
                member.id,
                'Honeypot message cleanup complete; temporary ban removed.',
            );
        } catch (unbanError) {
            // The account remains banned if Discord rejects the unban. Keep the
            // failure visible so moderators can resolve it instead of hiding it.
            logger.error('Honeypot softban succeeded but automatic unban failed for ' + member.user.tag + ' in guild ' + guild.id + ':', unbanError);
            return true;
        }

        logger.warn('Honeypot softbanned ' + member.user.tag + ' (' + member.id + ') in guild ' + guild.id);

        try {
            await logModerationAction({
                client,
                guild,
                event: {
                    action: 'Member Softbanned',
                    target: member.user.tag + ' (' + member.id + ')',
                    executor: (client.user?.tag || 'Slop Studio') + ' (' + (client.user?.id || 'system') + ')',
                    reason,
                    metadata: {
                        userId: member.id,
                        moderatorId: client.user?.id || null,
                        source: 'honeypot',
                        channelId: message.channel.id,
                        deleteMessageSeconds: MESSAGE_DELETE_SECONDS,
                        softban: true,
                    },
                },
            });
        } catch (logError) {
            logger.error('Failed to write honeypot moderation log for ' + member.id + ':', logError);
        }

        return true;
    } catch (error) {
        logger.error('Honeypot softban failed for ' + member.user.tag + ' (' + member.id + ') in guild ' + guild.id + ':', error);
        await message.delete().catch(() => {});
        return true;
    } finally {
        processingMembers.delete(memberKey);
    }
}
