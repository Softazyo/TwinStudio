// rea decompile_all
// name: FUN_140001094
// address: 0x140001094
// body: available
// range: 0x140001094-0x1400011b3 inclusive
// non_contiguous: false
// provider: Ghidra 12.1.4 (ghidra)
// analysis_profile: b119a543d4f86946bc603a6525e3b8a3ef8e5f4ba621fca08cbc240d54fac7e3
// limitations: Pseudocode is Ghidra decompiler output, not original source and not text-equivalent to Hopper output.
// pseudocode: provider-specific; not original source


/* WARNING: Function: __security_check_cookie replaced with injection: security_check_cookie */

void FUN_140001094(undefined8 param_1,byte *param_2,undefined8 param_3,undefined8 param_4,
                  undefined8 *param_5,undefined8 param_6,undefined8 *param_7,undefined8 *param_8,
                  undefined8 param_9,undefined8 param_10,undefined8 param_11)

{
  longlong lVar1;
  longlong lVar2;
  undefined1 auStackY_d8 [32];
  _EVENT_DATA_DESCRIPTOR local_a8 [2];
  undefined8 local_88;
  undefined8 local_80;
  undefined8 local_78;
  undefined8 local_70;
  undefined *local_68;
  int local_60;
  undefined4 local_5c;
  undefined *local_58;
  int local_50;
  undefined4 local_4c;
  undefined8 local_48;
  undefined8 local_40;
  undefined8 local_38;
  undefined8 local_30;
  undefined8 local_28;
  undefined8 local_20;
  ulonglong local_18;
  
  local_18 = DAT_140034400 ^ (ulonglong)auStackY_d8;
  local_28 = param_11;
  lVar2 = -1;
  local_38 = param_10;
  local_60 = 2;
  local_48 = param_9;
  local_20 = 4;
  local_30 = 4;
  local_40 = 8;
  local_58 = (undefined *)*param_8;
  if (local_58 == (undefined *)0x0) {
    local_58 = &DAT_14002b210;
    local_50 = local_60;
  }
  else {
    lVar1 = -1;
    do {
      lVar1 = lVar1 + 1;
    } while (*(short *)(local_58 + lVar1 * 2) != 0);
    local_50 = (int)lVar1 * 2 + 2;
  }
  local_4c = 0;
  local_68 = (undefined *)*param_7;
  if (local_68 == (undefined *)0x0) {
    local_68 = &DAT_14002b210;
  }
  else {
    do {
      lVar2 = lVar2 + 1;
    } while (*(short *)(local_68 + lVar2 * 2) != 0);
    local_60 = (int)lVar2 * 2 + 2;
  }
  local_78 = param_6;
  local_5c = 0;
  local_88 = *param_5;
  local_70 = 8;
  local_80 = 0x10;
  FUN_1400012dc(0x1400341f8,param_2,(LPCGUID)0x0,(LPCGUID)0x0,9,local_a8);
  return;
}

