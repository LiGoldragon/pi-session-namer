{
  description = "Pi extension that names new sessions automatically";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forEachSystem = nixpkgs.lib.genAttrs systems;
    in
    {
      packages = forEachSystem (system:
        let
          pkgs = import nixpkgs { inherit system; };
        in
        {
          default = self.packages.${system}.pi-session-namer;
          pi-session-namer = pkgs.stdenvNoCC.mkDerivation {
            pname = "pi-session-namer";
            version = "0.1.0";
            src = self;

            dontBuild = true;

            installPhase = ''
              runHook preInstall

              packageRoot=$out/share/pi-packages/pi-session-namer
              mkdir -p "$packageRoot"
              cp -R index.ts package.json README.md LICENSE tsconfig.json types "$packageRoot"/

              runHook postInstall
            '';

            meta = {
              description = "Pi extension that names new sessions automatically";
              homepage = "https://github.com/LiGoldragon/pi-session-namer";
              license = pkgs.lib.licenses.mit;
            };
          };
        });

      checks = forEachSystem (system:
        let
          pkgs = import nixpkgs { inherit system; };
        in
        {
          typecheck = pkgs.stdenvNoCC.mkDerivation {
            pname = "pi-session-namer-typecheck";
            version = "0.1.0";
            src = self;

            nativeBuildInputs = [ pkgs.typescript ];

            buildPhase = ''
              runHook preBuild
              tsc --noEmit --project tsconfig.json
              runHook postBuild
            '';

            installPhase = ''
              runHook preInstall
              touch $out
              runHook postInstall
            '';
          };
        });

      formatter = forEachSystem (system:
        let
          pkgs = import nixpkgs { inherit system; };
        in
        pkgs.nixpkgs-fmt);
    };
}
