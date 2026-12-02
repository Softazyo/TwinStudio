// rea decompile_all
// name: FUN_140001008
// address: 0x140001008
// body: available
// range: 0x140001008-0x14000108c inclusive
// non_contiguous: false
// provider: Ghidra 12.1.4 (ghidra)
// analysis_profile: b119a543d4f86946bc603a6525e3b8a3ef8e5f4ba621fca08cbc240d54fac7e3
// limitations: Pseudocode is Ghidra decompiler output, not original source and not text-equivalent to Hopper output.
// pseudocode: provider-specific; not original source


/* WARNING: Function: __security_check_cookie replaced with injection: security_check_cookie */

void FUN_140001008(undefined8 param_1,byte *param_2,undefined8 param_3,undefined8 param_4,
                  undefined8 *param_5,undefined8 param_6)

{
  undefined1 auStackY_88 [32];
  _EVENT_DATA_DESCRIPTOR local_58 [2];
  undefined8 local_38;
  undefined4 local_30;
  undefined4 local_2c;
  undefined8 local_28;
  undefined4 local_20;
  undefined4 local_1c;
  ulonglong local_18;
  
  local_18 = DAT_140034400 ^ (ulonglong)auStackY_88;
  local_28 = param_6;
  local_1c = 0;
  local_20 = 8;
  local_38 = *param_5;
  local_2c = 0;
  local_30 = 0x10;
  FUN_1400012dc(0x1400341f8,param_2,(LPCGUID)0x0,(LPCGUID)0x0,4,local_58);
  return;
}

