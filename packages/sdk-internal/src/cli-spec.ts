/**
 * The one structured description of the `moreflow` command line: commands,
 * options, authentication modes, exit codes and canonical examples.
 *
 * `--help` (help.ts), the synced sections of packages/cli/README.md
 * (readme-sections.ts, checked by `bun run check:cli-docs`) and any other
 * documentation render from this module, so they cannot drift from it.
 * Backend code and scripts import the same workspace
 * subpath.
 */

/** One command line option. */
export interface CliOptionSpec {
  /** The option as typed, e.g. `--max-items <n>`. */
  readonly flag: string;
  /** One line for tables and the overview. */
  readonly summary: string;
  /** Longer text for the command's own --help; defaults to the summary. */
  readonly detail?: string;
  /** The subcommand this option belongs to, when a command has subcommands (e.g. `login` or `use`). */
  readonly subcommand?: string;
}

/** One example invocation. */
export interface CliExampleSpec {
  readonly command: string;
  readonly description?: string;
}

/** One top-level command such as `call`. */
export interface CliCommandSpec {
  readonly name: string;
  /** The synopsis shown in the overview, e.g. `moreflow describe <operationId>`. */
  readonly synopsis: string;
  /** One line for the overview and the README commands table. */
  readonly summary: string;
  /** Full usage lines for the command's own --help. */
  readonly usage: readonly string[];
  /** Paragraphs for the command's own --help. */
  readonly description: readonly string[];
  readonly options: readonly CliOptionSpec[];
  /** Subcommands (`auth`, `sandbox`), each a word after the command name. */
  readonly subcommands: readonly CliSubcommandSpec[];
  /** Paragraphs printed after options and subcommands. */
  readonly notes: readonly string[];
  readonly examples: readonly CliExampleSpec[];
  /** Whether the overview lists it with the commands rather than under authentication. */
  readonly group: 'operations' | 'authentication';
}

export interface CliSubcommandSpec {
  readonly name: string;
  readonly summary: string;
  readonly detail: string;
}

/** One way to give the CLI a credential. */
export interface CliAuthModeSpec {
  readonly id: 'oauth' | 'api-token' | 'environment' | 'profile';
  readonly name: string;
  /** The command or setting that selects it. */
  readonly usage: string;
  readonly summary: string;
}

/** One environment variable the CLI reads. */
export interface CliEnvironmentVariableSpec {
  readonly name: string;
  readonly summary: string;
}

/** One process exit code. */
export interface CliExitCodeSpec {
  readonly code: number;
  /** The API error category it stands for, or the CLI's own outcome. */
  readonly category: string;
  /** Short wording for --help. */
  readonly short: string;
  /** Full wording for the README. */
  readonly meaning: string;
}

export interface CliSpec {
  readonly binary: string;
  readonly packageName: string;
  readonly tagline: string;
  readonly defaultBaseUrl: string;
  readonly commands: readonly CliCommandSpec[];
  readonly globalOptions: readonly CliOptionSpec[];
  readonly authModes: readonly CliAuthModeSpec[];
  /** The order in which a command picks its credential. */
  readonly credentialPrecedence: readonly string[];
  readonly environment: readonly CliEnvironmentVariableSpec[];
  readonly exitCodes: readonly CliExitCodeSpec[];
  /** Ways to pass the input of `call`. */
  readonly inputExamples: readonly CliExampleSpec[];
}

const resultOptions = [
  {
    flag: '--table',
    summary:
      'Align object rows in columns. Without --select, show up to 8 readable columns and name the hidden ones on stderr. With --all, buffer up to 1,000 rows. Incompatible with --pretty and --output.',
  },
  {
    flag: '--select <fields>',
    summary:
      'Keep comma-separated fields such as id,address.city on each item or resource. Missing fields are omitted, null values are kept, and a notice names each field no item has.',
  },
  {
    flag: '--output <path>',
    summary:
      'Atomically replace a file with JSON or --all NDJSON after success. Stdout reports { output, items, bytes }. A single resource counts as one item.',
  },
] as const;

export const cliSpec = {
  binary: 'moreflow',
  packageName: '@moreflow/cli',
  tagline: 'call the Moreflow operations API from a shell.',
  defaultBaseUrl: 'https://api.moreflow.io',
  commands: [
    {
      name: 'modules',
      group: 'operations',
      synopsis: 'moreflow modules',
      summary: 'List the operation modules.',
      usage: ['moreflow modules [--limit <n>] [--cursor <cursor>] [--all [--max-items <n>]]'],
      description: [
        "Prints the operations.modules.list page { items, nextCursor } as returned: each module's id, purpose, operationCount, and whether this credential reaches any of its operations (reachable: false means a broader grant or plan is needed). Pass an id to moreflow find --module.",
      ],
      options: [
        { flag: '--limit <n>', summary: 'Page size (1 to 100, default 100).' },
        {
          flag: '--all',
          summary: 'Read every page.',
          detail: 'Follow nextCursor and print every item on its own line.',
        },
        { flag: '--max-items <n>', summary: 'With --all: stop after n items.' },
        ...resultOptions,
        { flag: '--cursor <cursor>', summary: 'Start at the page a nextCursor named.' },
      ],
      subcommands: [],
      notes: [],
      examples: [{ command: 'moreflow modules' }],
    },
    {
      name: 'find',
      group: 'operations',
      synopsis: 'moreflow find <query> [--module <id>]',
      summary: 'Search operations.',
      usage: [
        'moreflow find [query] [--module <id>] [--reachable] [--effect <effect>] [--kind <kind>] [--sandbox-policy <policy>] [--limit <n>] [--cursor <cursor>] [--all [--max-items <n>]]',
      ],
      description: [
        'Searches the operations this credential can see, best match first. Without a query it lists them by id. Prints the operations.discovery.list page { items, nextCursor } as returned; with --all, every item on its own line.',
      ],
      options: [
        { flag: '--reachable', summary: 'Only operations covered by this credential’s scopes.' },
        { flag: '--effect <effect>', summary: 'Filter by operation effect, such as read or bulk_write.' },
        { flag: '--kind <kind>', summary: 'Only query, mutation or job operations.' },
        { flag: '--sandbox-policy <policy>', summary: 'In a sandbox, filter by allow, simulate or deny.' },
        { flag: '--module <id>', summary: 'Only operations of this module.' },
        { flag: '--limit <n>', summary: 'Page size (1 to 100).' },
        {
          flag: '--all',
          summary: 'Read every page.',
          detail: 'Follow nextCursor and print every item on its own line.',
        },
        { flag: '--max-items <n>', summary: 'With --all: stop after n items.' },
        ...resultOptions,
        { flag: '--cursor <cursor>', summary: 'Start at the page a nextCursor named.' },
      ],
      subcommands: [],
      notes: [],
      examples: [
        { command: 'moreflow find send invoice' },
        { command: 'moreflow find --reachable --effect read --kind query --table' },
        { command: 'moreflow find --profile sandbox --sandbox-policy simulate' },
        { command: 'moreflow find --module clients --limit 100' },
        { command: 'moreflow find --module clients --all' },
      ],
    },
    {
      name: 'describe',
      group: 'operations',
      synopsis: 'moreflow describe <operationId>',
      summary: 'Input, examples, errors and safety of one operation.',
      usage: ['moreflow describe <operationId> [--related] [--full] [--example]'],
      description: [
        'Prints the operations.discovery.get contract of one operation as returned: description, effect, confirmation and reversibility, idempotency, the input JSON Schema with its sharedSchemas, example inputs, declared errors with their recovery and, for this credential, reachable, callerPolicy and sandboxPolicy.',
      ],
      options: [
        {
          flag: '--example',
          summary: 'Print only the first example input as JSON. If absent, emit a notice on stderr.',
        },
        { flag: '--related', summary: 'Level 2: adds agent planning metadata, relatedOperations and nextOperations.' },
        { flag: '--full', summary: 'Level 2 plus the output schema, example outputs and platform errors.' },
      ],
      subcommands: [],
      notes: [],
      examples: [
        { command: 'moreflow describe clients.create --pretty' },
        { command: 'moreflow describe clients.create --example' },
        { command: 'moreflow describe clients.create --related' },
      ],
    },
    {
      name: 'plan',
      group: 'operations',
      synopsis: 'moreflow plan <operationId> [input] [--check]',
      summary: 'Check input and permissions without running an operation.',
      usage: ['moreflow plan <operationId> [input] [--check]'],
      description: [
        'Prints operations.preflight.get as JSON. Pass a JSON object inline, as @file or via - for stdin. Checks the target account, scopes, input schema, agent policy and sandbox restrictions without requesting approval. Domain state is checked only at execution. A valid plan exits 0 by default for every decision.',
      ],
      options: [
        {
          flag: '--check',
          summary: 'Exit 0 for ready, 4 for needs_permission or blocked, 6 for needs_input, 7 for needs_approval.',
        },
      ],
      subcommands: [],
      notes: [],
      examples: [{ command: 'moreflow plan clients.list' }, { command: 'moreflow plan clients.create @input.json' }],
    },
    {
      name: 'call',
      group: 'operations',
      synopsis: 'moreflow call <operationId> [input]',
      summary: 'Run an operation.',
      usage: ['moreflow call <operationId> [input] [options]'],
      description: [
        'Runs one operation. input is a JSON object: inline, @file, or - for stdin. Omit it for an operation without required input.',
      ],
      options: [
        {
          flag: '--all',
          summary: 'Read every page of a list.',
          detail: 'For a list operation: follow nextCursor and print every item on its own line.',
        },
        { flag: '--cursor <cursor>', summary: 'With --all: resume at this cursor.' },
        { flag: '--max-items <n>', summary: 'With --all: stop after n items.' },
        ...resultOptions,
        {
          flag: '--idempotency-key <key>',
          summary: 'The key of this write.',
          detail:
            'The key of this write. The CLI generates one per call; pass the key a failure reported to repeat that call without running the write twice.',
        },
        {
          flag: '--confirm',
          summary: 'Approve a write that requires confirmation.',
          detail:
            'Approves a write that requires confirmation. Pass it only after the person you act for approved this exact change.',
        },
        {
          flag: '--approval-token <token>',
          summary: 'Retry an approved agent action.',
          detail: 'The token a CONFIRMATION_REQUIRED failure returned, once that approval was granted in Moreflow.',
        },
        {
          flag: '--wait',
          summary: 'Poll a returned job for up to 30 seconds.',
          detail:
            'Follow the returned status read for up to 30 seconds. On timeout, stdout keeps the latest result and stderr gives a resumable read command. Inspect job status and individual outcomes even on exit 0. Calls without job metadata return immediately.',
        },
        {
          flag: '--meta',
          summary: 'Include response metadata with the body.',
          detail:
            'Print { body, metadata } for a single successful call. Simulation and replay notices always go to stderr. Incompatible with --all.',
        },
        {
          flag: '--wait-for-approval',
          summary: 'Wait for an agent approval, then retry once.',
          detail:
            'When the write waits for the approval of the person who connected this agent, poll agent.approvals.get with backoff and run the approved retry once with its approval token. Exits non-zero when the approval is rejected, expires, or the wait times out; the error keeps the idempotency key and the approval (approvalId, approvalToken, reviewUrl), and a timeout names the exact command that resumes the same wait.',
        },
        {
          flag: '--approval-timeout <seconds>',
          summary: 'With --wait-for-approval: how long to wait.',
          detail: 'How long --wait-for-approval waits for the decision: default 900 seconds, at most 3600.',
        },
      ],
      subcommands: [],
      notes: [],
      examples: [
        { command: `moreflow call clients.list '{"limit":5}'` },
        { command: 'moreflow call clients.list --all --max-items 200 --select id,email --output clients.jsonl' },
        { command: `moreflow call clients.create '{"firstName":"Ada","lastName":"Lovelace"}'` },
        { command: `moreflow call clients.delete '{"clientId":"c1","expectedVersion":3}'` },
      ],
    },
    {
      name: 'upload',
      group: 'operations',
      synopsis: 'moreflow upload <path> --purpose <purpose>',
      summary: 'Upload a local file and print its storage reference.',
      usage: ['moreflow upload <path> --purpose <purpose> [options]'],
      description: [
        'Uploads files up to 10 MiB inline and streams larger files to a signed URL. Prints the finalized JSON response including storageRef and storageObjectId.',
      ],
      options: [
        { flag: '--purpose <purpose>', summary: 'Required storage purpose.' },
        { flag: '--content-type <mime>', summary: 'Override the MIME type inferred from the file name.' },
        { flag: '--file-name <name>', summary: 'Override the local file name.' },
        { flag: '--visibility <v>', summary: 'private, public, account or client.' },
        { flag: '--resource-type <t>', summary: 'Type of the associated resource.' },
        { flag: '--resource-id <id>', summary: 'ID of the associated resource.' },
        { flag: '--client-id <id>', summary: 'ID of the associated client.' },
        { flag: '--metadata <json>', summary: 'JSON object with scalar values.' },
      ],
      subcommands: [],
      notes: [],
      examples: [{ command: 'moreflow upload report.pdf --purpose document' }],
    },
    {
      name: 'whoami',
      group: 'authentication',
      synopsis: 'moreflow whoami',
      summary: 'The account and grant the credential acts as.',
      usage: ['moreflow whoami'],
      description: [
        'Asks the API which account and grant the current credential acts as, and prints { profile, tokenSource, baseUrl, targetAccount, caller }; targetAccount is { id, source } with source flag, env or profile, or null. Run it before a write when more than one token is in play. For a sandbox trial profile it adds sandbox: the disposable agent_trial workspace, its expiry and the upgrade pointer.',
      ],
      options: [],
      subcommands: [],
      notes: [],
      examples: [{ command: 'moreflow whoami' }],
    },
    {
      name: 'doctor',
      group: 'authentication',
      synopsis: 'moreflow doctor [--offline]',
      summary: 'Check local configuration, credentials and API access.',
      usage: ['moreflow doctor [--offline]'],
      description: [
        'Prints a JSON report with ok, effective connection settings and checks. Warnings allow a successful exit. Failures return a nonzero exit code and skip any remaining network checks.',
      ],
      options: [{ flag: '--offline', summary: 'Skip OAuth refresh and caller verification.' }],
      subcommands: [],
      notes: [],
      examples: [{ command: 'moreflow doctor' }, { command: 'moreflow doctor --offline' }],
    },
    {
      name: 'auth',
      group: 'authentication',
      synopsis: 'moreflow auth <login|status|use|logout>',
      summary: 'Manage saved credential profiles.',
      usage: [
        'moreflow auth login [--with-token | --no-browser] [--profile <name>] [--base-url <url>] [--account <accountId> | --clear-account]',
        'moreflow auth status [--profile <name>] [--account <accountId>]',
        'moreflow auth use <profile> [--account <accountId> | --clear-account]',
        'moreflow auth logout [--profile <name>]',
      ],
      description: ['Saved credential profiles, kept in a file only you can read.'],
      options: [
        {
          flag: '--with-token',
          subcommand: 'login',
          summary: 'Save an API token instead of signing in through the browser.',
        },
        {
          flag: '--no-browser',
          subcommand: 'login',
          summary:
            'Sign in with a device code (RFC 8628) instead of a local browser, for SSH, VPS, and headless machines.',
        },
        { flag: '--clear-account', summary: "With login or use: remove the profile's default account." },
      ],
      subcommands: [
        {
          name: 'login',
          summary: 'Sign in through the browser.',
          detail:
            'Signs in through the browser. The person signs in to Moreflow, picks the account and business areas, and how much the CLI may do without asking; writes beyond that wait for their approval. The login refreshes itself. --no-browser signs in with OAuth device authorization (RFC 8628) instead, for a remote, SSH, or headless machine: it prints a verification URL and a code (on stderr), the person approves on any device with a browser, and nothing listens on this machine. Logging in again to a saved profile keeps its API URL and default account unless --base-url, MOREFLOW_API_BASE_URL, --account or --clear-account changes them; the login is checked against that account before it is saved.',
        },
        {
          name: 'login --with-token',
          summary: 'Save an API token as a profile.',
          detail:
            'Saves an API token. Reads it from the terminal without echoing it, or from stdin: printf %s "$TOKEN" | moreflow auth login --with-token. Every credential is checked against the API before it is saved, and its profile (default: default) becomes the active one.',
        },
        {
          name: 'status',
          summary: 'List the profiles and the active one.',
          detail:
            'Lists the profiles with their default accounts, the active one, and the target account a command would use, and marks a sandbox trial profile with its sandbox metadata. Never prints a token.',
        },
        {
          name: 'use',
          summary: 'Make a saved profile the active one.',
          detail:
            "Makes a saved profile the active one. --account sets the profile's default account; --clear-account removes it.",
        },
        {
          name: 'logout',
          summary: 'Forget a saved credential.',
          detail:
            'Forgets a saved credential. A browser login is also ended on the server; revoke an API token in Moreflow to end it.',
        },
      ],
      notes: [
        'A command uses, in this order: --profile, MOREFLOW_API_TOKEN, MOREFLOW_PROFILE, the active profile.',
        "The target account is, in this order: --account, MOREFLOW_ACCOUNT_ID, the profile's default account. A MOREFLOW_API_TOKEN never uses a profile's account.",
      ],
      examples: [
        { command: 'moreflow auth login' },
        { command: 'moreflow auth login --no-browser' },
        { command: 'moreflow auth login --profile dev --base-url https://dev-api.moreflow.io' },
        { command: 'printf %s "$MOREFLOW_API_TOKEN" | moreflow auth login --with-token' },
        { command: 'moreflow auth use partner --account 3f2c8a1e-5b7d-4c9a-8e21-6d0f4b2a9c17' },
        { command: 'moreflow auth status' },
        { command: 'moreflow auth use dev' },
        { command: 'moreflow auth logout --profile dev' },
      ],
    },
    {
      name: 'sandbox',
      group: 'authentication',
      synopsis: 'moreflow sandbox <start|status|end>',
      summary: 'Try Moreflow for two hours without signing up.',
      usage: [
        'moreflow sandbox start [--locale de|en] [--profile <name>] [--base-url <url>]',
        'moreflow sandbox status [--profile <name>]',
        'moreflow sandbox end [--profile <name>]',
      ],
      description: [
        'A disposable agent_trial workspace with demo data, created without an account. It ends 2 hours after creation or after 1 hour without activity, AI calls have a EUR 0 budget, and nothing in it carries over to a real account.',
      ],
      options: [
        {
          flag: '--locale <de|en>',
          subcommand: 'start',
          summary: 'With start: the language of the demo data (default en).',
        },
      ],
      subcommands: [
        {
          name: 'start',
          summary: 'Create a trial and save its token.',
          detail:
            'Creates a trial without sending any saved credential, saves its token as a profile (default: sandbox) and makes it the active one. It can take up to a minute, and a SANDBOX_STARTING notice confirms the start. Prints the trial, its MCP URL and how to sign up; never the token.',
        },
        {
          name: 'status',
          summary: 'Show the trial of a profile.',
          detail:
            'Shows the saved trial of the active profile or --profile: account, expiry, MCP URL and signup pointer. Refuses a profile that is not a trial.',
        },
        {
          name: 'end',
          summary: 'End the trial and forget it.',
          detail:
            'Ends the trial on the server and removes its profile. A trial that already expired is forgotten too. Refuses a profile that is not a trial, so a live credential is never touched.',
        },
      ],
      notes: [
        'If MOREFLOW_API_TOKEN or MOREFLOW_PROFILE overrides the active trial, pass --profile sandbox (or your chosen name) on each command. Check the account with moreflow whoami --profile sandbox.',
        'To keep working for real, sign up at the signupUrl that start prints, or call moreflow_start_signup_checkout on the platform MCP.',
      ],
      examples: [
        { command: 'moreflow sandbox start --locale de' },
        { command: 'moreflow sandbox status' },
        { command: 'moreflow sandbox end' },
      ],
    },
    {
      name: 'completion',
      group: 'operations',
      synopsis: 'moreflow completion <bash|zsh|fish>',
      summary: 'Print a shell completion script.',
      usage: ['moreflow completion <bash|zsh|fish>'],
      description: ['Load the script in your shell to complete commands and options. For zsh, run compinit first.'],
      options: [],
      subcommands: ['bash', 'zsh', 'fish'].map((name) => ({
        name,
        summary: name,
        detail: 'Print completions for ' + name + '.',
      })),
      notes: [],
      examples: [
        { command: 'source <(moreflow completion bash)' },
        { command: 'source <(moreflow completion zsh)' },
        { command: 'moreflow completion fish | source' },
      ],
    },
  ],
  globalOptions: [
    { flag: '--pretty', summary: 'Indent JSON stdout by two spaces. Incompatible with --all and --table.' },
    { flag: '--profile <name>', summary: 'The saved profile to use; overrides MOREFLOW_API_TOKEN.' },
    { flag: '--base-url <url>', summary: "Overrides MOREFLOW_API_BASE_URL and the profile's URL." },
    {
      flag: '--account <accountId>',
      summary:
        "The client account's UUID a partner login acts in (sends X-Moreflow-Account-Id); overrides MOREFLOW_ACCOUNT_ID and the profile's default account. Not taken by sandbox.",
    },
    { flag: '--timeout-ms <n>', summary: 'Time limit per request (default 60000).' },
    { flag: '--max-retries <n>', summary: 'Retries after a 429, a 5xx or a network failure (default 2).' },
    { flag: '--help', summary: 'Print the overview, or one command’s reference.' },
    { flag: '--version', summary: 'Print the CLI version.' },
  ],
  authModes: [
    {
      id: 'oauth',
      name: 'Browser login',
      usage: 'moreflow auth login',
      summary: 'Sign in through the browser; the person chooses what the CLI may do.',
    },
    {
      id: 'api-token',
      name: 'API token profile',
      usage: 'moreflow auth login --with-token',
      summary: 'Save an API token as a profile (asks for it, or reads stdin).',
    },
    {
      id: 'environment',
      name: 'API token in the environment',
      usage: 'MOREFLOW_API_TOKEN',
      summary: 'Use a token for one shell without saving it.',
    },
    {
      id: 'profile',
      name: 'Profile selection',
      usage: '--profile <name>',
      summary: 'Pick a saved profile per command; moreflow auth use sets the active one.',
    },
  ],
  credentialPrecedence: ['--profile', 'MOREFLOW_API_TOKEN', 'MOREFLOW_PROFILE', 'the active profile'],
  environment: [
    { name: 'MOREFLOW_API_TOKEN', summary: 'An API token for this shell.' },
    { name: 'MOREFLOW_PROFILE', summary: 'The saved profile to use.' },
    {
      name: 'MOREFLOW_ACCOUNT_ID',
      summary: 'The client account a partner login acts in, sent as X-Moreflow-Account-Id.',
    },
    { name: 'MOREFLOW_API_BASE_URL', summary: 'Selects another environment (default https://api.moreflow.io).' },
    {
      name: 'MOREFLOW_NO_UPDATE_CHECK',
      summary: 'Set to 1 to turn off the daily check for a newer CLI version. CI also turns it off.',
    },
  ],
  exitCodes: [
    { code: 0, category: 'OK', short: 'ok', meaning: 'Success' },
    { code: 1, category: 'INTERNAL', short: 'internal', meaning: 'Internal error' },
    { code: 2, category: 'USAGE', short: 'usage', meaning: 'Wrong command line; nothing was sent' },
    { code: 3, category: 'UNAUTHENTICATED', short: 'unauthenticated', meaning: 'Unauthenticated' },
    {
      code: 4,
      category: 'PERMISSION_DENIED',
      short: 'permission denied',
      meaning: 'Permission denied (scope, plan or policy)',
    },
    { code: 5, category: 'NOT_FOUND', short: 'not found', meaning: 'Not found' },
    { code: 6, category: 'INVALID_ARGUMENT', short: 'invalid argument', meaning: 'Invalid argument' },
    {
      code: 7,
      category: 'FAILED_PRECONDITION',
      short: 'failed precondition',
      meaning: 'Failed precondition, including a required confirmation',
    },
    { code: 8, category: 'CONFLICT', short: 'conflict', meaning: 'Conflict' },
    { code: 9, category: 'RESOURCE_EXHAUSTED', short: 'rate or quota limit', meaning: 'Rate or quota limit' },
    {
      code: 10,
      category: 'UNAVAILABLE',
      short: 'unavailable',
      meaning: 'Unavailable (network, timeout or server failure)',
    },
  ],
  inputExamples: [
    { command: `moreflow call clients.list '{"limit":5}'` },
    { command: 'moreflow call clients.create @client.json' },
    { command: 'moreflow call clients.create - < client.json' },
  ],
} as const satisfies CliSpec;

export type CliCommandName = (typeof cliSpec.commands)[number]['name'];

export const cliCommandNames: readonly CliCommandName[] = cliSpec.commands.map((command) => command.name);

/** The spec of one command, or undefined for an unknown name. */
export function findCliCommand(name: string): CliCommandSpec | undefined {
  return cliSpec.commands.find((command) => command.name === name);
}
