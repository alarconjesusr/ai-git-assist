
import * as vscode from 'vscode';

export interface GitBranch {
    name?: string;

    upstream?: {
        remote: string;
        name: string;
        commit?: string;
    };

    ahead?: number;
    behind?: number;
}

export interface GitChange {
    uri: vscode.Uri;
}

export interface GitRemote {
    name: string;
    fetchUrl?: string;
    pushUrl?: string;
    isReadOnly: boolean;
}

export interface GitCommit {
    hash: string;
    message: string;
}

export interface GitRepositoryState {
    HEAD?: GitBranch;

    remotes: GitRemote[];

    indexChanges: GitChange[];
    workingTreeChanges: GitChange[];
    untrackedChanges: GitChange[];
    mergeChanges: GitChange[];

    onDidChange: vscode.Event<void>;
}

export interface GitRepositoryUI {
    selected: boolean;
    onDidChange: vscode.Event<void>;
}

export interface GitRepository {
    rootUri: vscode.Uri;

    state: GitRepositoryState;

    ui: GitRepositoryUI;

    onDidCommit: vscode.Event<void>;
    onDidCheckout: vscode.Event<void>;

    status(): Promise<void>;

    createBranch(
        name: string,
        checkout: boolean,
        ref?: string
    ): Promise<void>;

    add(paths: string[]): Promise<void>;

    commit(message: string): Promise<void>;

    push(
        remoteName?: string,
        branchName?: string,
        setUpstream?: boolean
    ): Promise<void>;

    log(options?: {
        maxEntries?: number;
    }): Promise<GitCommit[]>;

    diff(cached?: boolean): Promise<string>;
}

export interface GitApi {
    git: {
        path: string;
    };

    repositories: GitRepository[];

    onDidOpenRepository:
        vscode.Event<GitRepository>;

    onDidCloseRepository:
        vscode.Event<GitRepository>;
}

export interface GitExtension {
    getAPI(version: 1): GitApi;
}
