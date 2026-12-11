
import * as vscode from 'vscode';

import {
    GitExtension
} from './git/GitTypes';

import {
    GitService
} from './git/GitService';

import {
    AssistantViewProvider
} from './ui/AssistantViewProvider';

export async function activate(
    context: vscode.ExtensionContext
) {

    // Initialize VS Code Git API.

    const gitExtension =
        vscode.extensions.getExtension<GitExtension>(
            'vscode.git'
        );

    if (!gitExtension) {

        vscode.window.showErrorMessage(
            'AI Git Assistant: Git extension not found.'
        );

        return;
    }

    if (!gitExtension.isActive) {
        await gitExtension.activate();
    }

    const gitApi =
        gitExtension.exports.getAPI(1);

    const gitService =
        new GitService(gitApi);

    const output =
        vscode.window.createOutputChannel(
            'AI Git Assistant'
        );

    context.subscriptions.push(output);

    // Register the assistant view.

    const provider =
        new AssistantViewProvider(gitService);

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            AssistantViewProvider.viewType,
            provider,
            {
                webviewOptions: {
                    retainContextWhenHidden: true
                }
            }
        )
    );

    // Watch repository changes.

    const watchedRepositories =
        new WeakSet<object>();

    function watchRepository(
        repository: typeof gitApi.repositories[number]
    ) {

        if (watchedRepositories.has(repository)) {
            return;
        }

        watchedRepositories.add(repository);

        context.subscriptions.push(
            repository.state.onDidChange(() => {
                void provider.refresh();
            })
        );

        context.subscriptions.push(
            repository.onDidCommit(() => {
                void provider.refresh();
            })
        );

        context.subscriptions.push(
            repository.onDidCheckout(() => {
                void provider.refresh();
            })
        );

        context.subscriptions.push(
            repository.ui.onDidChange(() => {
                void provider.refresh();
            })
        );
    }

    gitApi.repositories.forEach(watchRepository);

    // Refresh when a repository is opened.

    context.subscriptions.push(
        gitApi.onDidOpenRepository(repository => {

            watchRepository(repository);

            void provider.refresh();
        })
    );

    // Refresh when a repository is closed.

    context.subscriptions.push(
        gitApi.onDidCloseRepository(() => {
            void provider.refresh();
        })
    );

    // Refresh when workspace folders change.

    context.subscriptions.push(
        vscode.workspace.onDidChangeWorkspaceFolders(() => {
            void provider.refresh();
        })
    );

    // -----------------------------------------
    // GENERATE BRANCH
    // -----------------------------------------

    context.subscriptions.push(

        vscode.commands.registerCommand(
            'aiGitAssistant.createBranch',
            async () => {

                const action = 'generateBranch';

                try {

                    provider.setBusy(true, action);

                    const repository =
                        gitService.getRepository();

                    await repository.status();

                    const files =
                        gitService.getChangedPaths();

                    const suggestion =
                        await gitService.suggestBranchNameWithAI(files);

                    const branchName =
                        await vscode.window.showInputBox({

                            title: 'AI Git Assistant',

                            prompt:
                                'Generate your working branch name',

                            value: suggestion,

                            validateInput: value =>
                                gitService.validateBranchName(value)
                        });

                    if (!branchName) {
                        return;
                    }

                    const confirmation =
                        await vscode.window.showInformationMessage(

                            `Create branch "${branchName}"?`,

                            {
                                modal: true
                            },

                            'Create Branch'
                        );

                    if (confirmation !== 'Create Branch') {
                        return;
                    }

                    await gitService.createBranch(branchName);

                    output.appendLine(
                        `Branch created: ${branchName}`
                    );

                    vscode.window.showInformationMessage(
                        `Branch "${branchName}" created successfully.`
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Generate Branch error: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);

                    await provider.refresh();
                }
            }
        )
    );

    // -----------------------------------------
    // COPY BRANCH NAME
    // -----------------------------------------

    context.subscriptions.push(

        vscode.commands.registerCommand(
            'aiGitAssistant.copyBranchName',
            async () => {

                const action = 'copyBranch';

                try {

                    provider.setBusy(true, action);

                    const state =
                        await gitService.getDashboard();

                    if (!state.branch) {
                        throw new Error(
                            'There is no working branch to copy.'
                        );
                    }

                    await vscode.env.clipboard.writeText(
                        state.branch
                    );

                    provider.showMessage(
                        'Branch name copied to clipboard.'
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Copy Branch Name error: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);

                    await provider.refresh();
                }
            }
        )
    );

    // -----------------------------------------
    // RENAME BRANCH
    // -----------------------------------------

    context.subscriptions.push(

        vscode.commands.registerCommand(
            'aiGitAssistant.renameBranch',
            async () => {

                const action = 'renameBranch';

                try {

                    provider.setBusy(true, action);

                    const state =
                        await gitService.getDashboard();

                    if (!state.branch) {
                        throw new Error(
                            'There is no working branch to rename.'
                        );
                    }

                    const newName =
                        await vscode.window.showInputBox({

                            title: 'AI Git Assistant',

                            prompt: 'Rename the current branch',

                            value: state.branch,

                            validateInput: value =>
                                gitService.validateBranchName(value)
                        });

                    if (!newName || newName === state.branch) {
                        return;
                    }

                    const confirmation =
                        await vscode.window.showInformationMessage(

                            `Rename branch "${state.branch}" to "${newName}"?`,

                            {
                                modal: true
                            },

                            'Rename Branch'
                        );

                    if (confirmation !== 'Rename Branch') {
                        return;
                    }

                    await gitService.renameBranch(
                        state.branch,
                        newName
                    );

                    output.appendLine(
                        `Branch renamed: ${state.branch} -> ${newName}`
                    );

                    vscode.window.showInformationMessage(
                        `Branch renamed to "${newName}".`
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Rename Branch error: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);

                    await provider.refresh();
                }
            }
        )
    );

    // -----------------------------------------
    // GENERATE PULL REQUEST
    // -----------------------------------------

    context.subscriptions.push(

        vscode.commands.registerCommand(
            'aiGitAssistant.createPullRequest',
            async () => {

                const action = 'generatePullRequest';

                try {

                    const state =
                        await gitService.getDashboard();

                    if (!state.repositoryAvailable) {

                        throw new Error(
                            'No Git repository is open.'
                        );
                    }

                    if (!state.branch) {

                        throw new Error(
                            'Generate a working branch first.'
                        );
                    }

                    if (!state.canGeneratePullRequest) {

                        throw new Error(
                            'A working branch is required to prepare a Pull Request.'
                        );
                    }

                    provider.setBusy(true, action);

                    const baseBranch =
                        await gitService.getDefaultBaseBranch();

                    provider.openPullRequestForm({
                        branch: state.branch,
                        baseBranch,
                        branchNeedsPush: state.branchNeedsPush
                    });

                    output.appendLine(
                        `Pull Request draft opened for: ${state.branch}`
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Generate PR error: ${message}`
                    );

                    vscode.window.showWarningMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);

                    await provider.refresh();
                }
            }
        )
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(
            'aiGitAssistant.pushBranch',
            async (data: {
                sourceBranch?: unknown;
            } | undefined) => {

                const action = 'pushBranch';

                try {

                    if (
                        !data ||
                        typeof data.sourceBranch !== 'string'
                    ) {
                        throw new Error(
                            'Choose a source branch to push.'
                        );
                    }

                    provider.setBusy(true, action);

                    await gitService.pushBranch(data.sourceBranch);

                    output.appendLine(
                        `Branch pushed: ${data.sourceBranch}`
                    );

                    provider.showMessage(
                        `Branch "${data.sourceBranch}" pushed successfully.`
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Push Branch error: ${message}`
                    );

                    provider.showMessage(
                        `Could not push branch: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);

                    await provider.refresh();
                }
            }
        )
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(
            'aiGitAssistant.generatePullRequestDraft',
            async (data: {
                baseBranch?: unknown;
                sourceBranch?: unknown;
            } | undefined) => {

                const action = 'generatePullRequestDraft';

                try {

                    if (
                        !data ||
                        typeof data.baseBranch !== 'string' ||
                        typeof data.sourceBranch !== 'string'
                    ) {
                        throw new Error(
                            'Choose a source branch and enter a base branch.'
                        );
                    }

                    provider.setBusy(true, action);

                    const draft =
                        await gitService.suggestPullRequestWithAI(
                            data.baseBranch,
                            data.sourceBranch
                        );

                    provider.showPullRequestDraft(draft);

                    output.appendLine(
                        'Pull Request draft generated with Copilot.'
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Generate PR Draft error: ${message}`
                    );

                    provider.showMessage(
                        `Could not generate PR draft: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );

                } finally {

                    provider.setBusy(false, action);
                }
            }
        )
    );

    context.subscriptions.push(
        vscode.commands.registerCommand(
            'aiGitAssistant.copyPullRequestDraft',
            async (data: {
                sourceBranch?: unknown;
                baseBranch?: unknown;
                title?: unknown;
                body?: unknown;
            } | undefined) => {

                try {

                    if (
                        !data ||
                        typeof data.sourceBranch !== 'string' ||
                        typeof data.baseBranch !== 'string' ||
                        typeof data.title !== 'string' ||
                        typeof data.body !== 'string' ||
                        !data.title.trim()
                    ) {
                        throw new Error(
                            'Enter a Pull Request title before copying the draft.'
                        );
                    }

                    const draft = [
                        `Title: ${data.title.trim()}`,
                        `Base: ${data.baseBranch.trim()}`,
                        `Compare: ${data.sourceBranch.trim()}`,
                        '',
                        data.body.trim()
                    ].join('\n');

                    await vscode.env.clipboard.writeText(draft);

                    provider.showMessage(
                        'Pull Request draft copied to clipboard.'
                    );

                } catch (error) {

                    const message =
                        error instanceof Error
                            ? error.message
                            : String(error);

                    output.appendLine(
                        `Copy PR Draft error: ${message}`
                    );

                    vscode.window.showErrorMessage(
                        `AI Git Assistant: ${message}`
                    );
                }
            }
        )
    );

    output.appendLine(
        'AI Git Assistant activated successfully.'
    );

    await provider.refresh();
}

export function deactivate() {}
