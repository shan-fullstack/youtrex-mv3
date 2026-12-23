Set fso = CreateObject("Scripting.FileSystemObject")
Set WshShell = CreateObject("WScript.Shell")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.Run Chr(34) & currentDir & "\start-youtrex.bat" & Chr(34), 0
Set WshShell = Nothing
Set fso = Nothing