// TwinStudio's safety box for the automatic game checks (Godot, and Rust builds).
//
// TwinStudio runs every AI-written Godot game headless for a few hundred frames before the owner presses Play.
// This helper starts that Godot inside a Windows AppContainer, so even a game that got past TwinStudio's static
// scan cannot:
//   - use the network (the container gets no network capability, loopback included),
//   - read or write the owner's files (an AppContainer reaches only what is opened to it),
//   - start other programs (the job holds only Godot itself),
//   - outlive the check (the job kills it when this helper ends).
//
// Usage: twinstudio-sandbox.exe [--processes N] [--memory GB] [--read <folder>]... [--write <folder>]... -- <program> [arguments]...
// --processes is how many processes the box may hold at once, 1 to 64 (default 1): 2 for Godot's _console.exe, which
// is a small launcher that starts the real Godot as its child; more for a Rust build (cargo, rustc, the linker).
// --memory is the most memory the whole box may use, 1 to 16 GB (default 4).
// --read opens a folder (and what is inside) to the container for reading, --write for reading and writing.
// Write access is taken back when the program ends. On a failure of the box itself, the helper prints a line that
// starts with "TwinStudio sandbox:" to stderr and exits with code 125, and the program is never started outside it.
//
// Build: C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /optimize /platform:x64 /target:exe
//        /out:sandbox\twinstudio-sandbox.exe sandbox\Sandbox.cs   (package-windows.mjs does this)
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using System.Text;

static class Sandbox
{
    const string ContainerName = "TwinStudio.GodotCheck";
    const int Failed = 125;

    [StructLayout(LayoutKind.Sequential)]
    struct SECURITY_CAPABILITIES { public IntPtr AppContainerSid; public IntPtr Capabilities; public int CapabilityCount; public int Reserved; }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct STARTUPINFO
    {
        public int cb; public string lpReserved; public string lpDesktop; public string lpTitle;
        public int dwX, dwY, dwXSize, dwYSize, dwXCountChars, dwYCountChars, dwFillAttribute, dwFlags;
        public short wShowWindow, cbReserved2; public IntPtr lpReserved2, hStdInput, hStdOutput, hStdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct STARTUPINFOEX { public STARTUPINFO StartupInfo; public IntPtr lpAttributeList; }

    [StructLayout(LayoutKind.Sequential)]
    struct PROCESS_INFORMATION { public IntPtr hProcess, hThread; public int dwProcessId, dwThreadId; }

    [StructLayout(LayoutKind.Sequential)]
    struct IO_COUNTERS { public ulong ReadOps, WriteOps, OtherOps, ReadBytes, WriteBytes, OtherBytes; }

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_BASIC_LIMIT_INFORMATION
    {
        public long PerProcessUserTimeLimit, PerJobUserTimeLimit; public int LimitFlags;
        public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize; public int ActiveProcessLimit;
        public UIntPtr Affinity; public int PriorityClass, SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct JOBOBJECT_EXTENDED_LIMIT_INFORMATION
    {
        public JOBOBJECT_BASIC_LIMIT_INFORMATION BasicLimitInformation; public IO_COUNTERS IoInfo;
        public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
    }

    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int CreateAppContainerProfile(string name, string displayName, string description, IntPtr capabilities, int count, out IntPtr sid);
    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int DeriveAppContainerSidFromAppContainerName(string name, out IntPtr sid);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool InitializeProcThreadAttributeList(IntPtr list, int count, int flags, ref IntPtr size);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool UpdateProcThreadAttribute(IntPtr list, uint flags, IntPtr attribute, IntPtr value, IntPtr size, IntPtr previous, IntPtr returnSize);
    [DllImport("kernel32.dll")]
    static extern void DeleteProcThreadAttributeList(IntPtr list);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcess(string application, StringBuilder commandLine, IntPtr processAttributes, IntPtr threadAttributes, bool inheritHandles, uint flags, IntPtr environment, string directory, ref STARTUPINFOEX startup, out PROCESS_INFORMATION info);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr attributes, string name);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool SetInformationJobObject(IntPtr job, int infoClass, ref JOBOBJECT_EXTENDED_LIMIT_INFORMATION info, int length);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
    [DllImport("kernel32.dll")] static extern uint ResumeThread(IntPtr thread);
    [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);
    [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);
    [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process, uint code);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    [DllImport("kernel32.dll")] static extern IntPtr GetStdHandle(int which);
    [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool DuplicateHandle(IntPtr sourceProcess, IntPtr source, IntPtr targetProcess, out IntPtr target, uint access, bool inherit, uint options);

    static int Fail(string why)
    {
        Console.Error.WriteLine("TwinStudio sandbox: " + why);
        return Failed;
    }

    // One argument quoted the way CommandLineToArgvW and the C runtime read it back.
    static string Quote(string argument)
    {
        if (argument.Length > 0 && argument.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return argument;
        var text = new StringBuilder("\"");
        int slashes = 0;
        foreach (char c in argument)
        {
            if (c == '\\') { slashes++; continue; }
            if (c == '"') { text.Append('\\', slashes * 2 + 1).Append('"'); slashes = 0; continue; }
            text.Append('\\', slashes).Append(c); slashes = 0;
        }
        return text.Append('\\', slashes * 2).Append('"').ToString();
    }

    static void Open(string folder, SecurityIdentifier sid, FileSystemRights rights)
    {
        var directory = new DirectoryInfo(folder);
        var acl = directory.GetAccessControl(AccessControlSections.Access);
        // Already open with these rights (a read folder from an earlier run): nothing to do. Setting it again would
        // walk every file inside, which takes long for a large folder such as a Rust toolchain.
        foreach (FileSystemAccessRule rule in acl.GetAccessRules(true, false, typeof(SecurityIdentifier)))
            if (rule.IdentityReference.Equals(sid) && rule.AccessControlType == AccessControlType.Allow && (rule.FileSystemRights & rights) == rights
                && (rule.InheritanceFlags & (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit)) == (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit)) return;
        acl.AddAccessRule(new FileSystemAccessRule(sid, rights, InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit, PropagationFlags.None, AccessControlType.Allow));
        directory.SetAccessControl(acl);
    }

    static void Close(string folder, SecurityIdentifier sid)
    {
        var directory = new DirectoryInfo(folder);
        if (!directory.Exists) return;
        var acl = directory.GetAccessControl(AccessControlSections.Access);
        acl.PurgeAccessRules(sid);
        directory.SetAccessControl(acl);
    }

    static int Main(string[] args)
    {
        var read = new List<string>();
        var write = new List<string>();
        int processes = 1;
        int memory = 4;
        int i = 0;
        for (; i < args.Length; i++)
        {
            if (args[i] == "--") { i++; break; }
            int number;
            if (args[i] == "--processes" && i + 1 < args.Length && int.TryParse(args[i + 1], out number) && number >= 1 && number <= 64)
            {
                processes = number;
                i++;
                continue;
            }
            if (args[i] == "--memory" && i + 1 < args.Length && int.TryParse(args[i + 1], out number) && number >= 1 && number <= 16)
            {
                memory = number;
                i++;
                continue;
            }
            if ((args[i] == "--read" || args[i] == "--write") && i + 1 < args.Length)
            {
                string folder = Path.GetFullPath(args[i + 1]);
                if (!Directory.Exists(folder)) return Fail("the folder to open does not exist");
                (args[i] == "--read" ? read : write).Add(folder);
                i++;
                continue;
            }
            return Fail("unknown option " + args[i]);
        }
        if (i >= args.Length) return Fail("no program was given");
        string program = Path.GetFullPath(args[i]);
        if (!File.Exists(program)) return Fail("the program does not exist");
        // Only a real program: Windows would run a .cmd or .bat through cmd.exe, outside what this box expects.
        if (!program.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) return Fail("only a .exe program can run in the safety box");
        var command = new StringBuilder(Quote(program));
        for (int k = i + 1; k < args.Length; k++) command.Append(' ').Append(Quote(args[k]));

        IntPtr sidPointer;
        int result = CreateAppContainerProfile(ContainerName, "TwinStudio game check", "Runs and builds AI-made games with no network and no access to your files.", IntPtr.Zero, 0, out sidPointer);
        if (result == unchecked((int)0x800700B7)) result = DeriveAppContainerSidFromAppContainerName(ContainerName, out sidPointer);
        if (result != 0) return Fail("the safety box could not be made (0x" + result.ToString("X8") + ")");
        var sid = new SecurityIdentifier(sidPointer);
        try
        {
            // Read access is left in place: it is the same for every check, and taking it back while another check
            // runs would break that one. Write access is taken back below.
            foreach (string folder in read) Open(folder, sid, FileSystemRights.ReadAndExecute);
            foreach (string folder in write) Open(folder, sid, FileSystemRights.Modify);
        }
        catch (Exception error) { return Fail("a folder could not be opened to the safety box: " + error.Message); }
        try { return Run(program, command, sidPointer, processes, memory); }
        finally
        {
            foreach (string folder in write) { try { Close(folder, sid); } catch { /* the folder may be gone already */ } }
        }
    }

    static int Run(string program, StringBuilder command, IntPtr sidPointer, int processes, int memory)
    {
        var capabilities = new SECURITY_CAPABILITIES { AppContainerSid = sidPointer };
        IntPtr capabilitiesPointer = Marshal.AllocHGlobal(Marshal.SizeOf(capabilities));
        Marshal.StructureToPtr(capabilities, capabilitiesPointer, false);

        // Only this helper's own stdin/stdout/stderr are passed on, so the program's output reaches TwinStudio and no
        // other handle leaks into the box.
        IntPtr self = GetCurrentProcess();
        var standard = new IntPtr[3];
        var inherited = new List<IntPtr>();
        int[] which = { -10, -11, -12 };
        for (int k = 0; k < 3; k++)
        {
            IntPtr handle = GetStdHandle(which[k]);
            IntPtr copy;
            if (handle != IntPtr.Zero && handle != new IntPtr(-1) && DuplicateHandle(self, handle, self, out copy, 0, true, 2))
            {
                standard[k] = copy;
                inherited.Add(copy);
            }
        }
        IntPtr handleList = Marshal.AllocHGlobal(IntPtr.Size * Math.Max(1, inherited.Count));
        for (int k = 0; k < inherited.Count; k++) Marshal.WriteIntPtr(handleList, k * IntPtr.Size, inherited[k]);

        IntPtr size = IntPtr.Zero;
        InitializeProcThreadAttributeList(IntPtr.Zero, 2, 0, ref size);
        IntPtr attributes = Marshal.AllocHGlobal(size);
        if (!InitializeProcThreadAttributeList(attributes, 2, 0, ref size)) return Fail("start settings failed (" + Marshal.GetLastWin32Error() + ")");
        try
        {
            if (!UpdateProcThreadAttribute(attributes, 0, (IntPtr)0x20009, capabilitiesPointer, (IntPtr)Marshal.SizeOf(capabilities), IntPtr.Zero, IntPtr.Zero))
                return Fail("the safety box could not be set (" + Marshal.GetLastWin32Error() + ")");
            if (inherited.Count > 0 && !UpdateProcThreadAttribute(attributes, 0, (IntPtr)0x20002, handleList, (IntPtr)(IntPtr.Size * inherited.Count), IntPtr.Zero, IntPtr.Zero))
                return Fail("the output could not be passed on (" + Marshal.GetLastWin32Error() + ")");

            IntPtr job = CreateJobObject(IntPtr.Zero, null);
            if (job == IntPtr.Zero) return Fail("the process limit could not be made (" + Marshal.GetLastWin32Error() + ")");
            var limits = new JOBOBJECT_EXTENDED_LIMIT_INFORMATION();
            // Kill on close, at most `processes` processes, `memory` GB of memory, and no error dialog that would keep it open.
            limits.BasicLimitInformation.LimitFlags = 0x2000 | 0x8 | 0x200 | 0x400;
            limits.BasicLimitInformation.ActiveProcessLimit = processes;
            limits.JobMemoryLimit = (UIntPtr)((ulong)memory << 30);
            if (!SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(limits))) return Fail("the process limit could not be set (" + Marshal.GetLastWin32Error() + ")");

            var startup = new STARTUPINFOEX();
            startup.StartupInfo.cb = Marshal.SizeOf(typeof(STARTUPINFOEX));
            startup.StartupInfo.dwFlags = 0x100;
            startup.StartupInfo.hStdInput = standard[0];
            startup.StartupInfo.hStdOutput = standard[1];
            startup.StartupInfo.hStdError = standard[2];
            startup.lpAttributeList = attributes;
            PROCESS_INFORMATION process;
            // EXTENDED_STARTUPINFO_PRESENT | CREATE_SUSPENDED | CREATE_NO_WINDOW
            if (!CreateProcess(program, command, IntPtr.Zero, IntPtr.Zero, inherited.Count > 0, 0x80000 | 0x4 | 0x08000000, IntPtr.Zero, null, ref startup, out process))
                return Fail("the program could not be started in the safety box (" + Marshal.GetLastWin32Error() + ")");
            if (!AssignProcessToJobObject(job, process.hProcess))
            {
                TerminateProcess(process.hProcess, 1);
                return Fail("the process limit could not be applied (" + Marshal.GetLastWin32Error() + ")");
            }
            ResumeThread(process.hThread);
            CloseHandle(process.hThread);
            WaitForSingleObject(process.hProcess, 0xFFFFFFFF);
            uint code;
            GetExitCodeProcess(process.hProcess, out code);
            CloseHandle(process.hProcess);
            return unchecked((int)code);
        }
        finally { DeleteProcThreadAttributeList(attributes); }
    }
}
