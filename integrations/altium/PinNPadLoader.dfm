object Form1: TForm1
  Left = 200
  Top = 120
  BorderStyle = bsSingle
  Caption = 'PinNPad Loader'
  ClientHeight = 656
  ClientWidth = 420
  Color = clBtnFace
  Font.Charset = DEFAULT_CHARSET
  Font.Color = clWindowText
  Font.Height = -12
  Font.Name = 'Segoe UI'
  Font.Style = []
  FormStyle = fsStayOnTop
  Position = poScreenCenter
  OnShow = Form1Show
  OnActivate = Form1Activate
  PixelsPerInch = 96
  TextHeight = 15
  object lbl_Title: TLabel
    Left = 16
    Top = 12
    Width = 300
    Height = 15
    Caption = 'PinNPad Loader  -  datasheet parts for Altium'
    Font.Charset = DEFAULT_CHARSET
    Font.Color = clWindowText
    Font.Height = -12
    Font.Name = 'Segoe UI'
    Font.Style = [fsBold]
    ParentFont = False
  end
  object btn_Studio: TButton
    Left = 16
    Top = 40
    Width = 388
    Height = 32
    Caption = 'Open PinNPad Studio'
    TabOrder = 0
    OnClick = btn_StudioClick
  end
  object lbl_Parts: TLabel
    Left = 16
    Top = 86
    Width = 300
    Height = 15
    Caption = 'Parts saved by PinNPad Studio (waiting to be added):'
  end
  object lst_Parts: TListBox
    Left = 16
    Top = 106
    Width = 388
    Height = 200
    ItemHeight = 15
    TabOrder = 0
    OnDblClick = lst_PartsDblClick
  end
  object btn_Refresh: TButton
    Left = 16
    Top = 314
    Width = 90
    Height = 28
    Caption = 'Refresh'
    TabOrder = 0
    OnClick = btn_RefreshClick
  end
  object btn_Open: TButton
    Left = 112
    Top = 314
    Width = 130
    Height = 28
    Caption = 'Open part file...'
    TabOrder = 0
    OnClick = btn_OpenClick
  end
  object btn_AddAll: TButton
    Left = 248
    Top = 314
    Width = 156
    Height = 28
    Caption = 'Add all to library'
    TabOrder = 0
    OnClick = btn_AddAllClick
  end
  object chk_Place: TCheckBox
    Left = 16
    Top = 352
    Width = 388
    Height = 19
    Caption = 'Place on the open schematic sheet after adding'
    Checked = True
    State = cbChecked
    TabOrder = 0
    OnClick = chk_PlaceClick
  end
  object chk_Replace: TCheckBox
    Left = 16
    Top = 374
    Width = 388
    Height = 19
    Caption = 'Replace parts that are already in the libraries (update)'
    TabOrder = 0
  end
  object btn_Add: TButton
    Left = 16
    Top = 402
    Width = 388
    Height = 38
    Caption = 'ADD TO DESIGN'
    TabOrder = 0
    OnClick = btn_AddClick
  end
  object lbl_Settings: TLabel
    Left = 16
    Top = 454
    Width = 300
    Height = 15
    Caption = 'Settings'
    Font.Charset = DEFAULT_CHARSET
    Font.Color = clWindowText
    Font.Height = -12
    Font.Name = 'Segoe UI'
    Font.Style = [fsBold]
    ParentFont = False
  end
  object lbl_Queue: TLabel
    Left = 16
    Top = 476
    Width = 300
    Height = 15
    Caption = 'Library folder (from PinNPad_config.ini)'
  end
  object txt_Queue: TEdit
    Left = 16
    Top = 494
    Width = 330
    Height = 23
    TabOrder = 0
    ReadOnly = True
  end
  object btn_Queue: TButton
    Left = 352
    Top = 493
    Width = 52
    Height = 25
    Caption = '...'
    TabOrder = 0
    OnClick = btn_QueueClick
  end
  object lbl_SchLib: TLabel
    Left = 16
    Top = 522
    Width = 300
    Height = 15
    Caption = 'Schematic library (empty = PinNPad.SchLib in library folder)'
  end
  object txt_SchLib: TEdit
    Left = 16
    Top = 540
    Width = 330
    Height = 23
    TabOrder = 0
    ReadOnly = True
  end
  object btn_SchLib: TButton
    Left = 352
    Top = 539
    Width = 52
    Height = 25
    Caption = '...'
    TabOrder = 0
    OnClick = btn_SchLibClick
  end
  object lbl_PcbLib: TLabel
    Left = 16
    Top = 568
    Width = 300
    Height = 15
    Caption = 'PCB library (empty = PinNPad.PcbLib in library folder)'
  end
  object txt_PcbLib: TEdit
    Left = 16
    Top = 586
    Width = 330
    Height = 23
    TabOrder = 0
    ReadOnly = True
  end
  object btn_PcbLib: TButton
    Left = 352
    Top = 585
    Width = 52
    Height = 25
    Caption = '...'
    TabOrder = 0
    OnClick = btn_PcbLibClick
  end
  object lbl_Message: TLabel
    ShowAccelChar = False
    Left = 16
    Top = 616
    Width = 388
    Height = 32
    AutoSize = False
    WordWrap = True
    Caption = ''
    Font.Charset = DEFAULT_CHARSET
    Font.Color = $00A05000
    Font.Height = -12
    Font.Name = 'Segoe UI'
    Font.Style = []
    ParentFont = False
  end
  object OpenDialog1: TOpenDialog
    Left = 360
    Top = 8
  end
  object Timer1: TTimer
    Interval = 2000
    OnTimer = Timer1Timer
    Left = 328
    Top = 8
  end
end
