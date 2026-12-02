// TwinStudio's Unreal helper (built into twinstudio-unreal-setup.exe by package-windows.mjs). It does two small things
// unreal.mjs cannot do from JavaScript, and nothing else:
//
//   adapters    lists the graphics cards in DirectX's high-performance order, the order Unreal's D3D12 numbers them
//               for -graphicsadapter, one per line: <index><TAB><video memory MB><TAB>hardware|software<TAB><name>.
//   adapters plain  the same list in DirectX's plain order, the order Unity numbers them for -force-device-index.
//   key-status  says whether TwinStudio's safety box may read Unreal's identifier key in the owner's own registry
//               (HKCU\Software\Epic Games\Unreal Engine\Identifiers): "ready", "no-key" or "no-access".
//   grant-key   gives the safety box (the AppContainer twinstudio.godotcheck) read-only access to that one key, and
//               first creates the key with a random MachineId if Unreal has not made one yet. Run only after the owner
//               agreed in TwinStudio. Unreal reads the machine ID at start-up and crashes in the box without it.
//
// It never runs inside the safety box, never starts another program and writes nothing outside that one key.
using System;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;
using Microsoft.Win32;

static class UnrealSetup
{
    const string ContainerName = "twinstudio.godotcheck";
    const string KeyPath = @"Software\Epic Games\Unreal Engine\Identifiers";

    [DllImport("userenv.dll", CharSet = CharSet.Unicode)]
    static extern int DeriveAppContainerSidFromAppContainerName(string name, out IntPtr sid);
    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)]
    static extern bool ConvertSidToStringSid(IntPtr sid, out IntPtr text);
    [DllImport("advapi32.dll")] static extern IntPtr FreeSid(IntPtr sid);
    [DllImport("kernel32.dll")] static extern IntPtr LocalFree(IntPtr memory);
    [DllImport("dxgi.dll")] static extern int CreateDXGIFactory1(ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IDXGIFactory1 factory);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct DXGI_ADAPTER_DESC1
    {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string Description;
        public uint VendorId, DeviceId, SubSysId, Revision;
        public UIntPtr DedicatedVideoMemory, DedicatedSystemMemory, SharedSystemMemory;
        public uint LuidLow; public int LuidHigh;
        public uint Flags;
    }
    // Only the methods up to the ones used are declared, in vtable order.
    [ComImport, Guid("770aae78-f26f-4dba-a829-253c83d1b387"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDXGIFactory1
    {
        void SetPrivateData(); void SetPrivateDataInterface(); void GetPrivateData(); void GetParent();
        void EnumAdapters(); void MakeWindowAssociation(); void GetWindowAssociation(); void CreateSwapChain(); void CreateSoftwareAdapter();
        [PreserveSig] int EnumAdapters1(uint index, [MarshalAs(UnmanagedType.Interface)] out IDXGIAdapter1 adapter);
    }
    // IDXGIFactory6 (Windows 10 1803 and later): IDXGIFactory1's methods, then those of IDXGIFactory2 to 5, then
    // EnumAdapterByGpuPreference.
    [ComImport, Guid("c1b6694f-ff09-44a9-b03c-77900a0a1d17"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDXGIFactory6
    {
        void SetPrivateData(); void SetPrivateDataInterface(); void GetPrivateData(); void GetParent();
        void EnumAdapters(); void MakeWindowAssociation(); void GetWindowAssociation(); void CreateSwapChain(); void CreateSoftwareAdapter();
        void EnumAdapters1(); void IsCurrent();
        void IsWindowedStereoEnabled(); void CreateSwapChainForHwnd(); void CreateSwapChainForCoreWindow(); void GetSharedResourceAdapterLuid();
        void RegisterStereoStatusWindow(); void RegisterStereoStatusEvent(); void UnregisterStereoStatus(); void RegisterOcclusionStatusWindow();
        void RegisterOcclusionStatusEvent(); void UnregisterOcclusionStatus(); void CreateSwapChainForComposition();
        void GetCreationFlags();
        void EnumAdapterByLuid(); void EnumWarpAdapter();
        void CheckFeatureSupport();
        [PreserveSig] int EnumAdapterByGpuPreference(uint index, int preference, ref Guid riid, [MarshalAs(UnmanagedType.Interface)] out IDXGIAdapter1 adapter);
    }
    [ComImport, Guid("29038f61-3839-4626-91fd-086879011a05"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IDXGIAdapter1
    {
        void SetPrivateData(); void SetPrivateDataInterface(); void GetPrivateData(); void GetParent();
        void EnumOutputs(); void GetDesc(); void CheckInterfaceSupport();
        [PreserveSig] int GetDesc1(out DXGI_ADAPTER_DESC1 desc);
    }

    static int Adapters(bool plain)
    {
        Guid id = typeof(IDXGIFactory1).GUID;
        IDXGIFactory1 factory;
        if (CreateDXGIFactory1(ref id, out factory) != 0) { Console.Error.WriteLine("no DirectX"); return 1; }
        for (uint i = 0; i < 16; i++)
        {
            IDXGIAdapter1 adapter;
            // 2 = DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE. Without IDXGIFactory6, DirectX's plain order.
            IDXGIFactory6 six = plain ? null : factory as IDXGIFactory6;
            Guid adapterId = typeof(IDXGIAdapter1).GUID;
            if ((six != null ? six.EnumAdapterByGpuPreference(i, 2, ref adapterId, out adapter) : factory.EnumAdapters1(i, out adapter)) != 0) break;
            DXGI_ADAPTER_DESC1 desc;
            if (adapter.GetDesc1(out desc) == 0)
            {
                ulong mb = (ulong)desc.DedicatedVideoMemory / (1024UL * 1024UL);
                string name = (desc.Description ?? "").Replace('\t', ' ').Replace('\r', ' ').Replace('\n', ' ').Trim();
                // Flags 2 = DXGI_ADAPTER_FLAG_SOFTWARE (Microsoft Basic Render Driver).
                Console.WriteLine(i + "\t" + mb + "\t" + ((desc.Flags & 2) != 0 ? "software" : "hardware") + "\t" + name);
            }
            Marshal.ReleaseComObject(adapter);
        }
        Marshal.ReleaseComObject(factory);
        return 0;
    }

    static SecurityIdentifier BoxSid()
    {
        IntPtr sid;
        if (DeriveAppContainerSidFromAppContainerName(ContainerName, out sid) != 0) throw new Exception("the safety box's identity was not found");
        try
        {
            IntPtr text;
            if (!ConvertSidToStringSid(sid, out text)) throw new Exception("the safety box's identity was not found");
            try { return new SecurityIdentifier(Marshal.PtrToStringUni(text)); } finally { LocalFree(text); }
        }
        finally { FreeSid(sid); }
    }

    static bool BoxMayRead(RegistryKey key, SecurityIdentifier sid)
    {
        RegistrySecurity security = key.GetAccessControl(AccessControlSections.Access);
        foreach (RegistryAccessRule rule in security.GetAccessRules(true, true, typeof(SecurityIdentifier)))
        {
            if (rule.AccessControlType == AccessControlType.Allow && sid.Equals(rule.IdentityReference) && (rule.RegistryRights & RegistryRights.ReadKey) == RegistryRights.ReadKey) return true;
        }
        return false;
    }

    static int KeyStatus()
    {
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(KeyPath, false))
        {
            if (key == null || key.GetValue("MachineId") == null) { Console.WriteLine("no-key"); return 0; }
            Console.WriteLine(BoxMayRead(key, BoxSid()) ? "ready" : "no-access");
            return 0;
        }
    }

    static int GrantKey()
    {
        SecurityIdentifier sid = BoxSid();
        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(KeyPath, RegistryKeyPermissionCheck.ReadWriteSubTree))
        {
            // Unreal's own format: 32 upper-case hexadecimal digits.
            if (key.GetValue("MachineId") == null) key.SetValue("MachineId", Guid.NewGuid().ToString("N").ToUpperInvariant(), RegistryValueKind.String);
            if (!BoxMayRead(key, sid))
            {
                RegistrySecurity security = key.GetAccessControl(AccessControlSections.Access);
                security.AddAccessRule(new RegistryAccessRule(sid, RegistryRights.ReadKey, InheritanceFlags.None, PropagationFlags.None, AccessControlType.Allow));
                key.SetAccessControl(security);
            }
        }
        Console.WriteLine("ready");
        return 0;
    }

    static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && args[0] == "adapters") return Adapters(false);
            if (args.Length == 2 && args[0] == "adapters" && args[1] == "plain") return Adapters(true);
            if (args.Length == 1 && args[0] == "key-status") return KeyStatus();
            if (args.Length == 1 && args[0] == "grant-key") return GrantKey();
            Console.Error.WriteLine("usage: twinstudio-unreal-setup.exe adapters | key-status | grant-key");
            return 2;
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("TwinStudio Unreal setup: " + error.Message);
            return 1;
        }
    }
}
