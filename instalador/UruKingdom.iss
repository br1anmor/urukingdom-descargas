; Instalador de UruKingdom Survivor: por usuario, sin permisos de administrador,
; en una carpeta donde el actualizador del juego puede escribir.
;
; Compilar (Origen = carpeta con el .exe y el .pck ya exportados):
;   ISCC.exe /DVersion=0.1.0 /DOrigen="C:\ruta\al\juego" UruKingdom.iss
; Genera salida\UruKingdomSurvivor-Setup.exe

#ifndef Version
  #error Falta /DVersion=X.Y.Z
#endif
#ifndef Origen
  #error Falta /DOrigen=carpeta_del_juego_exportado
#endif

#define Nombre "UruKingdom Survivor"
#define Exe "UruKingdom Survivor.exe"

[Setup]
; No cambiar el AppId: es lo que permite que una versión nueva reemplace a la anterior.
AppId={{6F1C2B7E-9A54-4D0B-8E2F-3B7A1C5D9E41}
AppName={#Nombre}
AppVersion={#Version}
DefaultDirName={localappdata}\Programs\{#Nombre}
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
DisableDirPage=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
SetupIconFile=icono.ico
UninstallDisplayIcon={app}\{#Exe}
OutputDir=salida
OutputBaseFilename=UruKingdomSurvivor-Setup

[Languages]
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[Tasks]
Name: "escritorio"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "{#Origen}\{#Exe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#Origen}\{#Nombre}.pck"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#Nombre}"; Filename: "{app}\{#Exe}"
Name: "{autodesktop}\{#Nombre}"; Filename: "{app}\{#Exe}"; Tasks: escritorio

[Run]
Filename: "{app}\{#Exe}"; Description: "{cm:LaunchProgram,{#Nombre}}"; Flags: nowait postinstall skipifsilent
