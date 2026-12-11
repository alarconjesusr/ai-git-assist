
import * as vscode from 'vscode';

import {
    GitService,
    DashboardState
} from '../git/GitService';

export class AssistantViewProvider
    implements vscode.WebviewViewProvider {

    public static readonly viewType =
        'aiGitAssistant.panel';

    private view?: vscode.WebviewView;

    constructor(
        private readonly gitService: GitService
    ) {}

    resolveWebviewView(
        webviewView: vscode.WebviewView
    ): void {

        this.view = webviewView;

        webviewView.webview.options = {
            enableScripts: true
        };

        webviewView.webview.html =
            this.getHtml(webviewView.webview);

        webviewView.webview.onDidReceiveMessage(
            async message => {

                const commands: Record<string, string> = {
                    generateBranch: 'aiGitAssistant.createBranch',
                    generatePullRequest: 'aiGitAssistant.createPullRequest',
                    generatePullRequestDraft: 'aiGitAssistant.generatePullRequestDraft',
                    copyPullRequestDraft: 'aiGitAssistant.copyPullRequestDraft',
                    copyBranch: 'aiGitAssistant.copyBranchName',
                    renameBranch: 'aiGitAssistant.renameBranch'
                };

                const command = commands[message.command];

                if (command) {
                    await vscode.commands.executeCommand(
                        command,
                        message.data
                    );
                }
            }
        );

        void this.refresh();
    }

    async refresh(): Promise<void> {

        if (!this.view) {
            return;
        }

        try {

            const state: DashboardState =
                await this.gitService.getDashboard();

            this.view.webview.postMessage({
                command: 'update',
                state
            });

        } catch (error) {

            this.view.webview.postMessage({
                command: 'error',
                message: error instanceof Error
                    ? error.message
                    : String(error)
            });
        }
    }

    setBusy(
        busy: boolean,
        action: string
    ): void {

        this.view?.webview.postMessage({
            command: 'busy',
            busy,
            action
        });
    }

    showMessage(message: string): void {

        this.view?.webview.postMessage({
            command: 'notice',
            message
        });
    }

    openPullRequestForm(
        data: { branch: string; baseBranch: string }
    ): void {

        this.view?.webview.postMessage({
            command: 'openPullRequestForm',
            data
        });
    }

    showPullRequestDraft(
        draft: { title: string; body: string }
    ): void {

        this.view?.webview.postMessage({
            command: 'pullRequestDraft',
            draft
        });
    }

    private getHtml(
        webview: vscode.Webview
    ): string {

        const nonce = getNonce();

        return `
        <!DOCTYPE html>
        <html lang="en">

        <head>

            <meta charset="UTF-8">

            <meta
                http-equiv="Content-Security-Policy"
                content="
                    default-src 'none';
                    style-src ${webview.cspSource} 'unsafe-inline';
                    script-src 'nonce-${nonce}';
                "
            >

            <meta
                name="viewport"
                content="width=device-width, initial-scale=1.0"
            >

            <style>

                * {
                    box-sizing: border-box;
                }

                body {
                    padding: 12px;
                    color: var(--vscode-foreground);
                    font-family: var(--vscode-font-family);
                    font-size: 12px;
                }

                .header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 3px;
                }

                .title {
                    font-size: 14px;
                    font-weight: 600;
                }

                .subtitle {
                    color: var(--vscode-descriptionForeground);
                    font-size: 11px;
                    margin-bottom: 22px;
                }

                .sparkle {
                    color: var(--vscode-textLink-foreground);
                    font-size: 19px;
                }

                .divider {
                    height: 1px;
                    background: var(--vscode-panel-border);
                    margin: 17px 0;
                }

                .section-title {
                    color: var(--vscode-descriptionForeground);
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 0.8px;
                    margin: 0 0 12px;
                }

                .item {
                    border: 1px solid var(--vscode-panel-border);
                    border-radius: 5px;
                    padding: 11px;
                    margin-bottom: 10px;
                    min-width: 0;
                }

                .item-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 8px;
                    margin-bottom: 9px;
                }

                .item-title {
                    display: flex;
                    align-items: center;
                    gap: 7px;
                    font-size: 12px;
                    font-weight: 600;
                }

                .item-icon {
                    font-size: 14px;
                }

                .value {
                    overflow-wrap: anywhere;
                    line-height: 1.5;
                    font-size: 11px;
                }

                .secondary {
                    margin-top: 5px;
                    color: var(--vscode-descriptionForeground);
                    font-size: 10px;
                    overflow-wrap: anywhere;
                }

                .empty {
                    color: var(--vscode-descriptionForeground);
                    font-style: italic;
                }

                .status {
                    font-size: 10px;
                    padding: 3px 7px;
                    border-radius: 10px;
                    background: var(--vscode-badge-background);
                    color: var(--vscode-badge-foreground);
                    white-space: nowrap;
                }

                .status.ready {
                    color: var(--vscode-testing-iconPassed);
                }

                .status.pending {
                    color: var(--vscode-descriptionForeground);
                }

                .branch-row {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 8px;
                }

                .branch-row .value {
                    flex: 1;
                    min-width: 0;
                }

                .branch-actions {
                    display: flex;
                    flex: 0 0 auto;
                    gap: 2px;
                }

                .icon-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 25px;
                    height: 25px;
                    padding: 0;
                    border: 0;
                    border-radius: 4px;
                    cursor: pointer;
                    color: var(--vscode-foreground);
                    background: transparent;
                    font-family: inherit;
                    font-size: 15px;
                }

                .icon-button:hover {
                    background: var(--vscode-toolbar-hoverBackground);
                }

                .icon-button:disabled {
                    opacity: 0.45;
                    cursor: not-allowed;
                }

                .action-button {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    gap: 5px;
                    min-width: 82px;
                    padding: 5px 12px;
                    border: 1px solid var(--vscode-button-border, transparent);
                    border-radius: 4px;
                    cursor: pointer;
                    font-family: inherit;
                    font-size: 11px;
                    font-weight: 600;
                    color: var(--vscode-button-foreground);
                    background: var(--vscode-button-background);
                }

                .action-button:hover {
                    background: var(--vscode-button-hoverBackground);
                }

                .action-button:disabled {
                    opacity: 0.45;
                    cursor: not-allowed;
                }

                .notice {
                    display: none;
                    padding: 8px;
                    margin-bottom: 12px;
                    border-radius: 4px;
                    background: var(--vscode-textBlockQuote-background);
                    color: var(--vscode-foreground);
                    overflow-wrap: anywhere;
                    line-height: 1.5;
                }

                .notice.visible {
                    display: block;
                }

                .empty-state {
                    padding: 16px 4px;
                    color: var(--vscode-descriptionForeground);
                    font-size: 12px;
                    text-align: center;
                    line-height: 1.6;
                }

                .pr-composer {
                    margin-top: 12px;
                    padding: 12px;
                    border: 1px solid var(--vscode-panel-border);
                    border-radius: 5px;
                }

                .field {
                    display: block;
                    margin: 0 0 12px;
                }

                .field-label {
                    display: block;
                    margin-bottom: 5px;
                    color: var(--vscode-descriptionForeground);
                    font-size: 11px;
                    font-weight: 600;
                }

                .field-input,
                .field-textarea {
                    width: 100%;
                    padding: 6px 8px;
                    border: 1px solid var(--vscode-input-border, transparent);
                    border-radius: 3px;
                    outline: none;
                    color: var(--vscode-input-foreground);
                    background: var(--vscode-input-background);
                    font-family: inherit;
                    font-size: 11px;
                }

                .field-input:focus,
                .field-textarea:focus {
                    border-color: var(--vscode-focusBorder);
                }

                .field-textarea {
                    min-height: 150px;
                    resize: vertical;
                    line-height: 1.5;
                }

                .composer-actions {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 7px;
                }

                .secondary-button {
                    padding: 5px 9px;
                    border: 1px solid var(--vscode-button-border, var(--vscode-panel-border));
                    border-radius: 4px;
                    cursor: pointer;
                    color: var(--vscode-button-secondaryForeground);
                    background: var(--vscode-button-secondaryBackground);
                    font-family: inherit;
                    font-size: 11px;
                }

                .secondary-button:hover {
                    background: var(--vscode-button-secondaryHoverBackground);
                }

                .secondary-button:disabled {
                    opacity: 0.45;
                    cursor: not-allowed;
                }

                .composer-help {
                    margin: 10px 0 0;
                    color: var(--vscode-descriptionForeground);
                    font-size: 10px;
                    line-height: 1.5;
                }

                [hidden] {
                    display: none !important;
                }

            </style>

        </head>

        <body>

            <div class="header">
                <div class="title">AI Git Assistant</div>
                <div class="sparkle">✦</div>
            </div>

            <div class="subtitle">
                Intelligent Git workflow automation
            </div>

            <div
                class="notice"
                id="notice"
                role="status"
                aria-live="polite"
            ></div>

            <div class="divider"></div>

            <!-- EMPTY REPOSITORY STATE -->

            <div
                class="empty-state"
                id="emptyState"
                hidden
            >
                No Git repository is open.
            </div>

            <!-- WORKFLOW CONTENT -->

            <div id="workflowContent">

                <div class="section-title">
                    WORKFLOW STATUS
                </div>

                <!-- BRANCH -->

                <div class="item">

                    <div class="item-header">

                        <div class="item-title">
                            <span class="item-icon">⎇</span>
                            Branch
                        </div>

                        <button
                            class="action-button"
                            id="generateBranch"
                            type="button"
                        >
                            ✦ Generate
                        </button>

                    </div>

                    <div class="branch-row">
                        <div
                            class="value"
                            id="branchValue"
                        >
                            <span class="empty">
                                No working branch.
                            </span>
                        </div>

                        <div class="branch-actions" id="branchActions" hidden>
                            <button
                                class="icon-button"
                                id="copyBranch"
                                type="button"
                                title="Copy branch name"
                                aria-label="Copy branch name"
                            >⧉</button>
                            <button
                                class="icon-button"
                                id="renameBranch"
                                type="button"
                                title="Rename branch"
                                aria-label="Rename branch"
                            >✎</button>
                        </div>
                    </div>

                    <div
                        class="secondary"
                        id="branchStatus"
                    >
                        Waiting
                    </div>

                </div>

                <!-- PULL REQUEST -->

                <div class="item">

                    <div class="item-header">

                        <div class="item-title">
                            <span class="item-icon">⑂</span>
                            Pull Request
                        </div>

                        <button
                            class="action-button"
                            id="generatePullRequest"
                            type="button"
                            disabled
                        >
                            ✦ Generate
                        </button>

                    </div>

                    <div
                        class="value"
                        id="prValue"
                    >
                        No linked pull request yet.
                    </div>

                    <div
                        class="secondary"
                        id="prStatus"
                    >
                        Push your branch to prepare a PR.
                    </div>

                </div>

                <div class="pr-composer" id="prComposer" hidden>

                    <div class="item-header">
                        <div class="item-title">Prepare Pull Request</div>
                        <button
                            class="icon-button"
                            id="closePrComposer"
                            type="button"
                            title="Close Pull Request form"
                            aria-label="Close Pull Request form"
                        >×</button>
                    </div>

                    <label class="field">
                        <span class="field-label">Source branch</span>
                        <input
                            class="field-input"
                            id="prSourceBranch"
                            type="text"
                            readonly
                        >
                    </label>

                    <label class="field">
                        <span class="field-label">Base branch</span>
                        <input
                            class="field-input"
                            id="prBaseBranch"
                            type="text"
                            placeholder="main"
                            autocomplete="off"
                        >
                    </label>

                    <label class="field">
                        <span class="field-label">Title</span>
                        <input
                            class="field-input"
                            id="prTitle"
                            type="text"
                            placeholder="Describe the purpose of this change"
                            maxlength="120"
                        >
                    </label>

                    <label class="field">
                        <span class="field-label">Description</span>
                        <textarea
                            class="field-textarea"
                            id="prBody"
                            placeholder="Summarize the changes and include relevant validation."
                        ></textarea>
                    </label>

                    <div class="composer-actions">
                        <button
                            class="action-button"
                            id="generatePrDraft"
                            type="button"
                        >✦ Generate with AI</button>
                        <button
                            class="secondary-button"
                            id="copyPrDraft"
                            type="button"
                        >Copy draft</button>
                    </div>

                    <p class="composer-help">
                        Review and edit the draft before creating your PR.
                        GitHub submission is not available yet.
                    </p>

                </div>

            </div>

            <script nonce="${nonce}">

                const vscode = acquireVsCodeApi();

                const workflowContent =
                    document.getElementById('workflowContent');

                const emptyState =
                    document.getElementById('emptyState');

                const branchButton =
                    document.getElementById('generateBranch');

                const prButton =
                    document.getElementById('generatePullRequest');

                const prComposer =
                    document.getElementById('prComposer');

                const prSourceBranch =
                    document.getElementById('prSourceBranch');

                const prBaseBranch =
                    document.getElementById('prBaseBranch');

                const prTitle =
                    document.getElementById('prTitle');

                const prBody =
                    document.getElementById('prBody');

                const generatePrDraftButton =
                    document.getElementById('generatePrDraft');

                const copyPrDraftButton =
                    document.getElementById('copyPrDraft');

                const branchActions =
                    document.getElementById('branchActions');

                const copyBranchButton =
                    document.getElementById('copyBranch');

                const renameBranchButton =
                    document.getElementById('renameBranch');

                const notice =
                    document.getElementById('notice');

                const busyActions = new Set();

                let currentState = null;

                function setText(id, value) {

                    document.getElementById(id).textContent =
                        value ?? '';
                }

                function setEmpty(id, message) {

                    const element =
                        document.getElementById(id);

                    element.textContent = message;
                    element.className = 'value empty';
                }

                function showNotice(message) {

                    notice.textContent = message;
                    notice.classList.add('visible');
                }

                function hideNotice() {

                    notice.textContent = '';
                    notice.classList.remove('visible');
                }

                function updateButtons() {

                    if (!currentState ||
                        !currentState.repositoryAvailable) {

                        branchButton.disabled = true;
                        prButton.disabled = true;
                        copyBranchButton.disabled = true;
                        renameBranchButton.disabled = true;
                        generatePrDraftButton.disabled = true;
                        copyPrDraftButton.disabled = true;

                        return;
                    }

                    const busy = busyActions.size > 0;
                    const hasBranch = Boolean(currentState.branch);

                    branchButton.disabled =
                        busy;

                    prButton.disabled =
                        !currentState.canGeneratePullRequest ||
                        busy;

                    copyBranchButton.disabled = !hasBranch || busy;
                    renameBranchButton.disabled = !hasBranch || busy;
                    generatePrDraftButton.disabled = !hasBranch || busy;
                    copyPrDraftButton.disabled = busy;
                }

                function showState(state) {

                    currentState = state;

                    // No Git repository:
                    // Replace WORKFLOW STATUS entirely.

                    if (!state.repositoryAvailable) {

                        workflowContent.hidden = true;
                        emptyState.hidden = false;

                        branchButton.disabled = true;
                        prButton.disabled = true;
                        branchActions.hidden = true;
                        copyBranchButton.disabled = true;
                        renameBranchButton.disabled = true;

                        return;
                    }

                    // Git repository available:
                    // Show normal workflow.

                    emptyState.hidden = true;
                    workflowContent.hidden = false;

                    // BRANCH

                    if (state.branch) {

                        branchActions.hidden = false;

                        setText(
                            'branchValue',
                            state.branch
                        );

                        setText(
                            'branchStatus',
                            state.branchStatus
                        );

                    } else {

                        branchActions.hidden = true;

                        setEmpty(
                            'branchValue',
                            'No working branch.'
                        );

                        setText(
                            'branchStatus',
                            state.branchStatus
                        );
                    }

                    // PULL REQUEST

                    if (state.pullRequest) {

                        setText(
                            'prValue',
                            state.pullRequest.title
                        );

                        setText(
                            'prStatus',
                            state.pullRequest.state
                        );

                    } else {

                        setText(
                            'prValue',
                            'No linked pull request yet.'
                        );

                        setText(
                            'prStatus',
                            state.pullRequestMessage
                        );
                    }

                    updateButtons();
                }

                function setBusy(action, busy) {

                    if (busy) {
                        busyActions.add(action);
                    } else {
                        busyActions.delete(action);
                    }

                    const button =
                        action === 'generateBranch'
                            ? branchButton
                            : action === 'generatePullRequest'
                                ? prButton
                                : action === 'generatePullRequestDraft'
                                    ? generatePrDraftButton
                                    : null;

                    if (button) {
                        button.textContent = busy
                            ? 'Generating...'
                            : action === 'generatePullRequestDraft'
                                ? '✦ Generate with AI'
                                : '✦ Generate';
                    }

                    updateButtons();
                }

                branchButton.addEventListener(
                    'click',
                    () => {

                        hideNotice();

                        vscode.postMessage({
                            command: 'generateBranch'
                        });
                    }
                );

                prButton.addEventListener(
                    'click',
                    () => {

                        hideNotice();

                        vscode.postMessage({
                            command: 'generatePullRequest'
                        });
                    }
                );

                document.getElementById('closePrComposer')
                    .addEventListener('click', () => {
                        prComposer.hidden = true;
                    });

                generatePrDraftButton.addEventListener(
                    'click',
                    () => {
                        hideNotice();

                        vscode.postMessage({
                            command: 'generatePullRequestDraft',
                            data: {
                                baseBranch: prBaseBranch.value,
                                sourceBranch: prSourceBranch.value
                            }
                        });
                    }
                );

                copyPrDraftButton.addEventListener(
                    'click',
                    () => {
                        hideNotice();

                        vscode.postMessage({
                            command: 'copyPullRequestDraft',
                            data: {
                                sourceBranch: prSourceBranch.value,
                                baseBranch: prBaseBranch.value,
                                title: prTitle.value,
                                body: prBody.value
                            }
                        });
                    }
                );

                copyBranchButton.addEventListener(
                    'click',
                    () => {

                        hideNotice();

                        vscode.postMessage({
                            command: 'copyBranch'
                        });
                    }
                );

                renameBranchButton.addEventListener(
                    'click',
                    () => {

                        hideNotice();

                        vscode.postMessage({
                            command: 'renameBranch'
                        });
                    }
                );

                window.addEventListener(
                    'message',
                    event => {

                        const message = event.data;

                        if (message.command === 'update') {
                            showState(message.state);
                        }

                        if (message.command === 'busy') {

                            setBusy(
                                message.action,
                                message.busy
                            );
                        }

                        if (message.command === 'error') {
                            showNotice(message.message);
                        }

                        if (message.command === 'notice') {
                            showNotice(message.message);
                        }

                        if (message.command === 'openPullRequestForm') {
                            prComposer.hidden = false;
                            prSourceBranch.value = message.data.branch;
                            prBaseBranch.value = message.data.baseBranch;
                            prTitle.value = '';
                            prBody.value = '';
                            prTitle.focus();
                        }

                        if (message.command === 'pullRequestDraft') {
                            prTitle.value = message.draft.title;
                            prBody.value = message.draft.body;
                            showNotice('AI draft generated. Review and edit it before copying.');
                        }
                    }
                );

            </script>

        </body>
        </html>
        `;
    }
}

function getNonce(): string {

    const chars =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

    let result = '';

    for (let i = 0; i < 32; i++) {

        result += chars.charAt(
            Math.floor(Math.random() * chars.length)
        );
    }

    return result;
}
