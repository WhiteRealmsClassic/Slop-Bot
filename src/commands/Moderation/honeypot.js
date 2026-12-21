import {
    ChannelType,
    PermissionFlagsBits,
    SlashCommandBuilder,
} from 'discord.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { successEmbed } from '../../utils/embeds.js';
import { TitanBotError, ErrorTypes } from '../../utils/errorHandler.js';
import { saveHoneypotConfig } from '../../services/honeypotService.js';

export default {
    data: new SlashCommandBuilder()
        .setName('honeypot')
        .setDescription('Configure a trap channel to catch compromised accounts.')
        .setDMPermission(false)
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption((option) =>
            option
                .setName('channel')
                .setDescription('The text channel to monitor as the honeypot.')
                .addChannelTypes(ChannelType.GuildText)
                .setRequired(true),
        )
        .addRoleOption((option) =>
            option
                .setName('immune_role')
                .setDescription('Members with this role will be exempt from the honeypot.')
                .setRequired(true),
        ),

    category: 'Moderation',

    async execute(interaction, config, client) {
        const channel = interaction.options.getChannel('channel');
        const immuneRole = interaction.options.getRole('immune_role');
        const botMember = interaction.guild.members.me
            ?? await interaction.guild.members.fetch(client.user.id).catch(() => null);

        if (!channel || channel.type !== ChannelType.GuildText) {
            throw new TitanBotError(
                'Invalid honeypot channel',
                ErrorTypes.USER_INPUT,
                'Choose a server text channel for the honeypot.',
            );
        }

        if (!immuneRole || immuneRole.id === interaction.guild.id) {
            throw new TitanBotError(
                'Invalid immune role',
                ErrorTypes.USER_INPUT,
                'Choose a specific staff role. The @everyone role cannot be immune.',
            );
        }

        if (!botMember?.permissions.has(PermissionFlagsBits.BanMembers)) {
            throw new TitanBotError(
                'Missing bot permission',
                ErrorTypes.PERMISSION,
                'I need the **Ban Members** permission to perform honeypot softbans.',
            );
        }

        if (!channel.permissionsFor(botMember)?.has(PermissionFlagsBits.ViewChannel)) {
            throw new TitanBotError(
                'Cannot view honeypot channel',
                ErrorTypes.PERMISSION,
                'I need permission to view the selected honeypot channel.',
            );
        }

        const saved = await saveHoneypotConfig(
            client,
            interaction.guild.id,
            channel.id,
            immuneRole.id,
        );

        if (!saved) {
            throw new TitanBotError(
                'Honeypot configuration could not be saved',
                ErrorTypes.DATABASE,
                'I could not save the honeypot configuration. Check the database and try again.',
            );
        }

        await InteractionHelper.universalReply(interaction, {
            embeds: [
                successEmbed(
                    'Honeypot enabled',
                    '**Trap channel:** ' + channel + '\n' +
                    '**Immune role:** ' + immuneRole + '\n' +
                    '**Action:** Softban, followed by immediate unban\n' +
                    '**Message cleanup:** Previous 7 days\n\n' +
                    'The server owner and members with Administrator permission are also exempt.',
                ),
            ],
        });
    },
};
