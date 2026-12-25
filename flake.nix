{
  description = "Solid 2 + TanStack fullstack Bun template dev shell";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
      ];
      forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAllSystems (pkgs: {
        # NixOS-patched builds of Chromium, Chromium Headless Shell, Firefox,
        # WebKit and FFmpeg. No FHS loader or unpatched shared libraries.
        playwright-browsers = pkgs.playwright-driver.browsers;
      });

      devShells = forAllSystems (
        pkgs:
        let
          browsers = pkgs.playwright-driver.browsers;
          playwrightVersion = pkgs.playwright-driver.version;
          chromium = pkgs.lib.getExe pkgs.chromium;
        in
        {
          default = pkgs.mkShell {
            name = "solid-bun-playwright";

            packages = [
              pkgs.bun
              pkgs.chromium
              pkgs.playwright-driver
              browsers
              pkgs.playwright-mcp
              pkgs.git
              pkgs.jq
              pkgs.curl
            ];

            env = {
              # Use the Nix store browsers instead of ~/.cache/ms-playwright or
              # `playwright install`. The audit scripts launch `CHROME_PATH`
              # (or auto-detect the system chromium) through playwright-core.
              PLAYWRIGHT_BROWSERS_PATH = "${browsers}";
              PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = "1";
              PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS = "1";
              # Nixpkgs' browser builds target Ubuntu 24.04 and Playwright does
              # not recognise NixOS as a host platform on its own.
              PLAYWRIGHT_HOST_PLATFORM_OVERRIDE = "ubuntu-24.04";
              CHROME_PATH = "${chromium}";
              PLAYWRIGHT_MCP_BROWSER = "chromium";
              PLAYWRIGHT_MCP_HEADLESS = "1";
            };

            shellHook = ''
              echo "solid-bun-playwright dev shell (playwright ${playwrightVersion})" >&2
              echo "  bun:      $(bun --version)" >&2
              echo "  chromium: ${chromium}" >&2
              echo "  browsers: $PLAYWRIGHT_BROWSERS_PATH" >&2
            '';
          };
        }
      );
    };
}
