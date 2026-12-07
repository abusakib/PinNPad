' SPDX-License-Identifier: MIT
' =============================================================================
'  PinNPad Loader for Altium Designer.
'  PINPAD_DIR = the PinNPad folder (the one with PinNPad_config.ini).
'  PinNPad Studio updates this line automatically when it starts.
'  Built the same way as SamacSys "Altium Library Loader" (VBScript + form),
'  using the Altium calls that work in AD 26.1.1+.
'
'  Run:  File > Run Script > PinNPad_Loader.PrjScr > PinNPadLoader.vbs > ShowLoader
' =============================================================================
Const PINPAD_DIR = ""
Const LOADER_VERSION = "1.0.0"
' If symbol pins point INTO the body after import, set this to True.
Const LOCATION_IS_HOT_END = False

Dim PartFiles(500)
Dim PartCount
Dim SchComponent
Dim SchDocFile
Dim LastPart
Dim SymColor        ' symbol graphics colour (SCOLOR record): blue for discrete symbols, dark red for IC boxes
Dim Busy            ' True while parts are being added (pauses auto refresh)
Dim LastSignature
Dim RegionErrors    ' polygon pads whose copper regions could not be created

' ---------------------------------------------------------------- helpers
Function RootDir()
    ' The PinNPad folder: the parent of the folder this loader runs from (works wherever the
    ' folder is, even before PinNPad Studio has written PINPAD_DIR). Falls back to PINPAD_DIR.
    Dim fso, prj, d
    Set fso = CreateObject("Scripting.FileSystemObject")
    RootDir = PINPAD_DIR
    On Error Resume Next
    prj = GetRunningScriptProjectName
    If Err.Number = 0 And prj <> "" Then
        d = fso.GetParentFolderName(fso.GetParentFolderName(prj))
        If fso.FileExists(d & "\PinNPad_config.ini") Then RootDir = d
        d = fso.GetParentFolderName(d)
        If fso.FileExists(d & "\pyproject.toml") And fso.FileExists(d & "\scripts\start_studio.bat") Then RootDir = d
    End If
    Err.Clear
    On Error GoTo 0
End Function

Function Fld(s, i)
    Dim a
    a = Split(Replace(s, vbCr, ""), "|")
    If i <= UBound(a) Then Fld = a(i) Else Fld = ""
End Function

Function FI(s, i)          ' integer field (micrometres or mils), locale independent
    Dim v
    v = Trim(Fld(s, i))
    If v = "" Then FI = 0 Else FI = CLng(v)
End Function

Function UM(v)             ' micrometres -> Altium coordinate
    UM = MMsToCoord(v / 1000)
End Function

' ---- settings live in <PinNPad folder>\PinNPad_config.ini (shared with PinNPad Studio)
Function IniFile()
    IniFile = RootDir() & "\PinNPad_config.ini"
End Function

Function IniGet(key, def)
    Dim fso, f, lines, i, l, p
    IniGet = def
    Set fso = CreateObject("Scripting.FileSystemObject")
    If Not fso.FileExists(IniFile()) Then Exit Function
    Set f = fso.OpenTextFile(IniFile(), 1)
    If f.AtEndOfStream Then
        f.Close
        Exit Function
    End If
    lines = Split(Replace(f.ReadAll, vbCr, ""), vbLf)
    f.Close
    For i = 0 To UBound(lines)
        l = Trim(lines(i))
        p = InStr(l, "=")
        If p > 1 And Left(l, 1) <> ";" Then
            If LCase(Trim(Left(l, p - 1))) = LCase(key) Then
                IniGet = Trim(Mid(l, p + 1))
                If IniGet = "" Then IniGet = def
                Exit Function
            End If
        End If
    Next
End Function

Sub IniSet(key, value)
    Dim fso, f, lines, i, l, p, found, out
    Set fso = CreateObject("Scripting.FileSystemObject")
    found = False
    out = ""
    If fso.FileExists(IniFile()) Then
        Set f = fso.OpenTextFile(IniFile(), 1)
        If Not f.AtEndOfStream Then lines = Split(Replace(f.ReadAll, vbCr, ""), vbLf) Else lines = Array("[library]")
        f.Close
    Else
        lines = Array("[library]")
    End If
    For i = 0 To UBound(lines)
        l = lines(i)
        p = InStr(l, "=")
        If p > 1 And Left(Trim(l), 1) <> ";" Then
            If LCase(Trim(Left(l, p - 1))) = LCase(key) Then
                l = key & " = " & value
                found = True
            End If
        End If
        If i < UBound(lines) Or l <> "" Then out = out & l & vbCrLf
    Next
    If Not found Then out = out & key & " = " & value & vbCrLf
    Set f = fso.CreateTextFile(IniFile(), True)
    f.Write out
    f.Close
End Sub

Function LibFolder()
    LibFolder = Trim(txt_Queue.Text)
End Function

Function QueueFolder()
    QueueFolder = LibFolder() & "\altium\queue"
End Function

Sub LoadSettings()
    txt_Queue.Text = IniGet("folder", "")
    txt_SchLib.Text = IniGet("altium_schlib", "")
    txt_PcbLib.Text = IniGet("altium_pcblib", "")
    chk_Place.Checked = (LCase(IniGet("place_on_schematic", "true")) <> "false")
End Sub

Sub SaveSettings()
    IniSet "folder", txt_Queue.Text
    IniSet "altium_schlib", txt_SchLib.Text
    IniSet "altium_pcblib", txt_PcbLib.Text
    If chk_Place.Checked Then IniSet "place_on_schematic", "true" Else IniSet "place_on_schematic", "false"
End Sub

Sub Msg(t)
    lbl_Message.Caption = t
    Form1.Refresh()
End Sub

' ---------------------------------------------------------------- part list
Function QueueSignature()
    ' names of the waiting part files, to notice changes without redrawing the list
    Dim fso, folder, file, d, s
    s = ""
    Set fso = CreateObject("Scripting.FileSystemObject")
    d = QueueFolder()
    If LibFolder() <> "" And fso.FolderExists(d) Then
        Set folder = fso.GetFolder(d)
        For Each file In folder.Files
            If (LCase(fso.GetExtensionName(file.Name)) = "ppart" Or LCase(fso.GetExtensionName(file.Name)) = "lgp") Then s = s & file.Name & "|" & file.DateLastModified & ";"
        Next
    End If
    QueueSignature = s
    Set fso = Nothing
End Function

Sub Timer1Timer(Sender)
    ' auto refresh: picks up parts saved in PinNPad Studio while the loader is open
    If Busy Then Exit Sub
    If QueueSignature() <> LastSignature Then RefreshList
End Sub

Sub Form1Activate(Sender)
    If Not Busy Then
        If QueueSignature() <> LastSignature Then RefreshList
    End If
End Sub

Sub RefreshList()
    Dim fso, folder, file, d, sel, k
    sel = ""
    If lst_Parts.ItemIndex >= 0 Then sel = lst_Parts.Items(lst_Parts.ItemIndex)
    LastSignature = QueueSignature()
    lst_Parts.Items.Clear
    PartCount = 0
    Set fso = CreateObject("Scripting.FileSystemObject")
    d = QueueFolder()
    If LibFolder() <> "" And fso.FolderExists(d) Then
        Set folder = fso.GetFolder(d)
        For Each file In folder.Files
            If (LCase(fso.GetExtensionName(file.Name)) = "ppart" Or LCase(fso.GetExtensionName(file.Name)) = "lgp") And PartCount < 500 Then
                PartFiles(PartCount) = file.Path
                lst_Parts.Items.Add fso.GetBaseName(file.Name)
                PartCount = PartCount + 1
            End If
        Next
    End If
    If PartCount = 0 Then
        If LibFolder() = "" Then
            Msg "Set the library folder below (the same as in PinNPad Studio)."
        Else
            Msg "No new parts in " & d & ". In PinNPad Studio set Output to Altium and click Save to library."
        End If
    Else
        Msg PartCount & " part(s) waiting. Select one and click ADD TO DESIGN."
        lst_Parts.ItemIndex = 0
        For k = 0 To PartCount - 1
            If lst_Parts.Items(k) = sel Then lst_Parts.ItemIndex = k
        Next
    End If
    Set fso = Nothing
End Sub

' ---------------------------------------------------------------- PCB primitives
Sub AddPad(footprint, L)
    ' PAD|num|x|y|w|h|shape(0 rect,1 round,2 roundrect)|drill|paste|plated|slot length|mask expansion|rotation (millidegrees)|corner %   (um)
    Dim apad, shape, drill, paste
    apad = PCBServer.PCBObjectFactory(ePadObject, eNoDimension, eCreate_Default)
    apad.Mode = ePadMode_Simple
    apad.Name = Fld(L, 1)
    shape = FI(L, 6) : drill = FI(L, 7) : paste = FI(L, 8)
    If shape = 0 Then
        apad.TopShape = eRectangular
    ElseIf shape = 1 Then
        apad.TopShape = eRounded
    Else
        apad.TopShape = eRoundedRectangular
        If FI(L, 13) > 0 Then apad.StackCRPctOnLayer(eTopLayer) = FI(L, 13) Else apad.StackCRPctOnLayer(eTopLayer) = 50
    End If
    apad.TopXSize = UM(FI(L, 4))
    apad.TopYSize = UM(FI(L, 5))
    If drill > 0 Then
        apad.HoleType = eRoundHole
        apad.HoleSize = UM(drill)
        apad.Plated = (Fld(L, 9) <> "0")   ' field 9: 0 = non-plated hole (mounting peg)
        If FI(L, 10) > drill Then   ' field 10: slot length (oval hole)
            apad.HoleType = eSlotHole
            apad.HoleWidth = UM(FI(L, 10))
            If FI(L, 5) > FI(L, 4) Then apad.HoleRotation = 90 Else apad.HoleRotation = 0
        End If
        apad.Layer = eMultiLayer
    Else
        apad.HoleSize = 0
        apad.Layer = eTopLayer
    End If
    If paste <> 0 Then
        apad.PasteMaskExpansionMode = eMaskExpansionMode_Manual
        apad.PasteMaskExpansion = UM(paste)
    End If
    If FI(L, 11) <> 0 Then   ' field 11: solder mask expansion (test pads with a larger opening)
        apad.SolderMaskExpansionMode = eMaskExpansionMode_Manual
        apad.SolderMaskExpansion = UM(FI(L, 11))
    End If
    apad.X = UM(FI(L, 2)) + footprint.X
    apad.Y = UM(FI(L, 3)) + footprint.Y
    If FI(L, 12) <> 0 Then apad.Rotation = FI(L, 12) / 1000   ' field 12: rotation in millidegrees
    footprint.Board.AddPCBObject(apad)
End Sub

Sub AddPolyPad(footprint, L)
    ' PADPOLY|num|anchor x|anchor y|anchor size|no paste|mask|points|x1|y1|x2|y2 ...   (um)
    ' Pads of any outline (ring, arc, octagon, polygon): a small round pad carries the pin number,
    ' regions on the copper, solder mask and paste layers carry the shape.
    Dim apad, n, i, k, reg, c, layers
    apad = PCBServer.PCBObjectFactory(ePadObject, eNoDimension, eCreate_Default)
    apad.Mode = ePadMode_Simple
    apad.Name = Fld(L, 1)
    apad.TopShape = eRounded
    apad.TopXSize = UM(FI(L, 4))
    apad.TopYSize = UM(FI(L, 4))
    apad.HoleSize = 0
    apad.Layer = eTopLayer
    apad.X = UM(FI(L, 2)) + footprint.X
    apad.Y = UM(FI(L, 3)) + footprint.Y
    footprint.Board.AddPCBObject(apad)
    n = FI(L, 7)
    layers = Array(eTopLayer, eTopSolder, eTopPaste)
    For k = 0 To 2
        If Not (k = 2 And FI(L, 5) = 1) Then
            On Error Resume Next
            reg = PCBServer.PCBObjectFactory(eRegionObject, eNoDimension, eCreate_Default)
            c = PCBServer.PCBContourFactory
            For i = 0 To n - 1
                c.AddPoint UM(FI(L, 8 + 2 * i)) + footprint.X, UM(FI(L, 9 + 2 * i)) + footprint.Y
            Next
            reg.SetOutlineContour c
            reg.Layer = layers(k)
            footprint.Board.AddPCBObject(reg)
            If Err.Number <> 0 Then
                LogStep "region of pad " & Fld(L, 1) & " on layer " & k & " failed: " & Err.Description
                RegionErrors = RegionErrors + 1
            End If
            Err.Clear
            On Error GoTo 0
        End If
    Next
End Sub

Function PcbLayer(s)
    If s = "silk" Then
        PcbLayer = eTopOverlay
    ElseIf s = "fab" Then
        PcbLayer = eMechanical13
    Else
        PcbLayer = eMechanical15
    End If
End Function

Sub AddLine(footprint, L)
    ' LINE|x1|y1|x2|y2|width|layer
    Dim atrack
    atrack = PCBServer.PCBObjectFactory(eTrackObject, eNoDimension, eCreate_Default)
    atrack.Width = UM(FI(L, 5))
    atrack.Layer = PcbLayer(Fld(L, 6))
    atrack.X1 = UM(FI(L, 1)) + footprint.X
    atrack.Y1 = UM(FI(L, 2)) + footprint.Y
    atrack.X2 = UM(FI(L, 3)) + footprint.X
    atrack.Y2 = UM(FI(L, 4)) + footprint.Y
    footprint.Board.AddPCBObject(atrack)
End Sub

Sub AddKeepout(footprint, L)
    ' KEEP|x1|y1|x2|y2  (antenna keep-out: a fill on the Keep-Out layer blocks copper on all layers)
    Dim afill
    afill = PCBServer.PCBObjectFactory(eFillObject, eNoDimension, eCreate_Default)
    afill.X1Location = UM(FI(L, 1)) + footprint.X
    afill.Y1Location = UM(FI(L, 2)) + footprint.Y
    afill.X2Location = UM(FI(L, 3)) + footprint.X
    afill.Y2Location = UM(FI(L, 4)) + footprint.Y
    afill.Rotation = 0
    afill.Layer = eKeepOutLayer
    footprint.Board.AddPCBObject(afill)
End Sub

Sub AddCircle(footprint, L)
    ' CIRC|x|y|r|width|layer
    Dim acircle
    acircle = PCBServer.PCBObjectFactory(eArcObject, eNoDimension, eCreate_Default)
    acircle.XCenter = UM(FI(L, 1)) + footprint.X
    acircle.YCenter = UM(FI(L, 2)) + footprint.Y
    acircle.Radius = UM(FI(L, 3))
    acircle.LineWidth = UM(FI(L, 4))
    acircle.StartAngle = 0
    acircle.EndAngle = 360
    acircle.Layer = PcbLayer(Fld(L, 5))
    footprint.Board.AddPCBObject(acircle)
End Sub

Function CountBodies(footprint)
    ' number of 3D bodies in a footprint, or -1 if it cannot be counted.
    ' Guarded: stops on any error and after 20000 objects (an unguarded loop can hang Altium).
    Dim it, o, n, k
    n = 0 : k = 0
    On Error Resume Next
    Set it = footprint.GroupIterator_Create
    If Err.Number <> 0 Then
        Err.Clear
        CountBodies = -1
        Exit Function
    End If
    Set o = it.FirstPCBObject
    Do While Err.Number = 0 And k < 20000
        If o Is Nothing Then Exit Do
        If o.ObjectId = eComponentBodyObject Then n = n + 1
        Set o = it.NextPCBObject
        k = k + 1
    Loop
    If Err.Number <> 0 Or k >= 20000 Then n = -1
    Err.Clear
    footprint.GroupIterator_Destroy(it)
    Err.Clear
    On Error GoTo 0
    CountBodies = n
End Function

Sub LogStep(s)
    ' progress log for troubleshooting: %TEMP%\PinNPad_Loader.log
    Dim fso, f, p
    On Error Resume Next
    Set fso = CreateObject("Scripting.FileSystemObject")
    p = CreateObject("WScript.Shell").ExpandEnvironmentStrings("%TEMP%") & "\PinNPad_Loader.log"
    Set f = fso.OpenTextFile(p, 8, True)
    f.WriteLine Now & "  " & s
    f.Close
    Err.Clear
    On Error GoTo 0
End Sub

Function StepFailed(stage, StepFile)
    ' report the first error of AddStep (instead of failing silently)
    StepFailed = False
    If Err.Number <> 0 Then
        MsgBox "The 3D model could not be added (" & stage & "):" & vbCrLf & Err.Description & " [" & Err.Number & "]" & vbCrLf & vbCrLf & StepFile, vbSystemModal, "PinNPad Loader"
        Err.Clear
        StepFailed = True
    End If
End Function

Sub AddStep(PCBLib, footprint, StepFile, L)
    ' same method as AltiumLL AssignSTEPmodel, with error reports and a fallback for AD 26.1.1+
    Dim fso, STEPmodel, Model, temp_fp, n0, n1
    Set fso = CreateObject("Scripting.FileSystemObject")
    If Not fso.FileExists(StepFile) Then
        MsgBox "3D model file not found:" & vbCrLf & StepFile & vbCrLf & vbCrLf & _
               "In PinNPad Studio set Output to Altium (or Both) and press Save to library again.", vbSystemModal, "PinNPad Loader"
        Exit Sub
    End If
    LogStep "3D: counting bodies"
    n0 = CountBodies(footprint)
    LogStep "3D: bodies before = " & n0
    On Error Resume Next
    temp_fp = PCBLib.CreateNewComponent
    PCBLib.CurrentComponent = temp_fp
    If StepFailed("temporary footprint", StepFile) Then Exit Sub
    STEPmodel = PCBServer.PCBObjectFactory(eComponentBodyObject, eNoDimension, eCreate_Default)
    LogStep "3D: reading " & StepFile
    Model = STEPmodel.ModelFactory_FromFilename(StepFile, False)
    LogStep "3D: read, error " & Err.Number
    If StepFailed("reading the STEP file", StepFile) Then
        PCBLib.RemoveComponent(temp_fp) : PCBLib.CurrentComponent = footprint : Exit Sub
    End If
    ' STEP|path|rotX|rotY|rotZ|offX|offY|offZ   (degrees, micrometres)
    Model.SetState FI(L, 2), FI(L, 3), FI(L, 4), UM(FI(L, 7))
    STEPmodel.Model = Model
    footprint.AddPCBObject(STEPmodel)
    If StepFailed("adding the model", StepFile) Then
        PCBLib.RemoveComponent(temp_fp) : PCBLib.CurrentComponent = footprint : Exit Sub
    End If
    PCBLib.RemoveComponent(temp_fp)
    PCBLib.CurrentComponent = footprint
    n1 = CountBodies(footprint)
    LogStep "3D: bodies after = " & n1
    If n0 >= 0 And n1 >= 0 And n1 <= n0 Then
        ' AD 26.1.1+: objects must be added through the board of the library
        footprint.Board.AddPCBObject(STEPmodel)
        Err.Clear
        n1 = CountBodies(footprint)
    End If
    STEPmodel.MoveByXY UM(FI(L, 5)), UM(FI(L, 6))
    If StepFailed("placing the model", StepFile) Then Exit Sub
    On Error GoTo 0
    If n0 >= 0 And n1 >= 0 And n1 <= n0 Then
        MsgBox "The 3D model was read but did not end up in footprint " & footprint.Name & "." & vbCrLf & StepFile, vbSystemModal, "PinNPad Loader"
    Else
        Msg "3D model added to " & footprint.Name
    End If
    Set fso = Nothing
End Sub

Function FindFootprint(PCBLib, name)
    Dim j, c
    FindFootprint = Empty
    For j = 0 To PCBLib.ComponentCount - 1
        c = PCBLib.GetComponent(j)
        If c.Name = name Then
            FindFootprint = c
            Exit Function
        End If
    Next
End Function

Function FootprintExists(PCBLib, name)
    Dim j, c
    FootprintExists = False
    For j = 0 To PCBLib.ComponentCount - 1
        c = PCBLib.GetComponent(j)
        If c.Name = name Then
            FootprintExists = True
            Exit Function
        End If
    Next
End Function

' ---------------------------------------------------------------- symbol primitives
Sub SetOwner(obj)
    obj.OwnerPartId = SchComponent.CurrentPartID
    obj.OwnerPartDisplayMode = SchComponent.DisplayMode
End Sub

Sub SymRect(L)
    Dim r
    Set r = SchServer.SchObjectFactory(eRectangle, eCreate_Default)
    r.LineWidth = eSmall
    r.Location = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 4)))
    r.Corner = Point(MilsToCoord(FI(L, 3)), MilsToCoord(FI(L, 2)))
    r.Color = SymColor
    r.AreaColor = RGB(255, 255, 176)
    r.IsSolid = (FI(L, 5) = 1)
    SetOwner r
    SchComponent.AddSchObject(r)
End Sub

Sub SymLine(L)
    Dim ln
    Set ln = SchServer.SchObjectFactory(eLine, eCreate_Default)
    ln.LineWidth = eSmall
    ln.Location = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 2)))
    ln.Corner = Point(MilsToCoord(FI(L, 3)), MilsToCoord(FI(L, 4)))
    ln.Color = SymColor
    SetOwner ln
    SchComponent.AddSchObject(ln)
End Sub

Sub SymText(L)
    ' STEXT|x|y|text[|size mils|bold]: with a size, x|y is the centre of the text (Arial, centred);
    ' without (older part files), x|y is the lower-left corner and Altium's default font is used
    Dim t, sz
    Set t = SchServer.SchObjectFactory(eLabel, eCreate_Default)
    t.Location = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 2)))
    t.Text = Fld(L, 3)
    t.Color = SymColor
    If Fld(L, 4) <> "" Then
        ' Altium schematic fonts: 1 point = 10 mils
        sz = CInt(FI(L, 4) / 10)
        If sz < 1 Then sz = 1
        On Error Resume Next
        t.FontId = SchServer.FontManager.GetFontID(sz, 0, False, False, (Fld(L, 5) = "1"), False, "Arial")
        t.Justification = eJustify_Center
        Err.Clear
        On Error GoTo 0
    End If
    SetOwner t
    SchComponent.AddSchObject(t)
End Sub

Sub SymTri(L)
    ' STRI|x1|y1|x2|y2|x3|y3[|colour]: a filled triangle (arrowheads, diodes, ground arrows), filled with the
    ' line colour, or with the given colour (LED). The outline is drawn as lines too, in case the polygon fails.
    Dim pg
    On Error Resume Next
    Set pg = SchServer.SchObjectFactory(ePolygon, eCreate_Default)
    pg.VerticesCount = 3
    pg.Vertex(1) = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 2)))
    pg.Vertex(2) = Point(MilsToCoord(FI(L, 3)), MilsToCoord(FI(L, 4)))
    pg.Vertex(3) = Point(MilsToCoord(FI(L, 5)), MilsToCoord(FI(L, 6)))
    pg.LineWidth = eSmall
    pg.Color = SymColor
    If Fld(L, 7) <> "" Then pg.AreaColor = CLng(Fld(L, 7)) Else pg.AreaColor = SymColor
    pg.IsSolid = True
    If Err.Number = 0 Then
        SetOwner pg
        SchComponent.AddSchObject(pg)
    End If
    Err.Clear
    On Error GoTo 0
    SymLine "SLINE|" & Fld(L, 1) & "|" & Fld(L, 2) & "|" & Fld(L, 3) & "|" & Fld(L, 4)
    SymLine "SLINE|" & Fld(L, 3) & "|" & Fld(L, 4) & "|" & Fld(L, 5) & "|" & Fld(L, 6)
    SymLine "SLINE|" & Fld(L, 5) & "|" & Fld(L, 6) & "|" & Fld(L, 1) & "|" & Fld(L, 2)
End Sub

Sub SymDot(L)
    ' SDOT|x|y|r: a filled junction dot (solid ellipse); a circle outline if the ellipse is not accepted
    Dim e, ok
    ok = False
    On Error Resume Next
    Set e = SchServer.SchObjectFactory(eEllipse, eCreate_Default)
    e.Location = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 2)))
    e.Radius = MilsToCoord(FI(L, 3))
    e.SecondaryRadius = MilsToCoord(FI(L, 3))
    e.LineWidth = eSmall
    e.Color = SymColor
    e.AreaColor = SymColor
    e.IsSolid = True
    If Err.Number = 0 Then
        SetOwner e
        SchComponent.AddSchObject(e)
        ok = (Err.Number = 0)
    End If
    Err.Clear
    On Error GoTo 0
    If Not ok Then SymArc "SARC|" & Fld(L, 1) & "|" & Fld(L, 2) & "|" & Fld(L, 3) & "|0|360"
End Sub

Sub SymArc(L)
    Dim a
    Set a = SchServer.SchObjectFactory(eArc, eCreate_Default)
    a.LineWidth = eSmall
    a.Location = Point(MilsToCoord(FI(L, 1)), MilsToCoord(FI(L, 2)))
    a.Radius = MilsToCoord(FI(L, 3))
    a.StartAngle = FI(L, 4)
    a.EndAngle = FI(L, 5)
    a.Color = SymColor
    SetOwner a
    SchComponent.AddSchObject(a)
End Sub

Sub SymParam(L)
    ' PARAM|name|value  -> hidden component parameter (Manufacturer, MPN, Value, Datasheet, Package...)
    Dim prm
    Set prm = SchServer.SchObjectFactory(eParameter, eCreate_Default)
    prm.Name = Fld(L, 1)
    prm.Text = Fld(L, 2)
    prm.ShowName = False
    prm.IsHidden = True
    SchComponent.AddSchObject(prm)
    If Fld(L, 1) = "Value" Then SchComponent.Comment.Text = Fld(L, 2)
End Sub

Function PinType(s)
    Select Case s
        Case "input": PinType = eElectricInput
        Case "output": PinType = eElectricOutput
        Case "bidir": PinType = eElectricIO
        Case "power", "gnd": PinType = eElectricPower
        Case "oc": PinType = eElectricOpenCollector
        Case "tristate": PinType = eElectricHiZ
        Case Else: PinType = eElectricPassive
    End Select
End Function

Sub SymPin(L)
    ' SPIN|num|name|x|y|dir(0 right,1 up,2 left,3 down = out of body)|len|type|hidename
    Dim apin, x, y, d, ln, dx, dy
    x = FI(L, 3) : y = FI(L, 4) : d = FI(L, 5) : ln = FI(L, 6)
    dx = 0 : dy = 0
    If d = 0 Then dx = 1
    If d = 1 Then dy = 1
    If d = 2 Then dx = -1
    If d = 3 Then dy = -1
    If LOCATION_IS_HOT_END Then
        x = x + dx * ln : y = y + dy * ln : d = (d + 2) Mod 4
    End If
    Set apin = SchServer.SchObjectFactory(ePin, eCreate_Default)
    apin.PinLength = MilsToCoord(ln)
    apin.Location = Point(MilsToCoord(x), MilsToCoord(y))
    apin.Color = 0
    If d = 0 Then apin.Orientation = eRotate0
    If d = 1 Then apin.Orientation = eRotate90
    If d = 2 Then apin.Orientation = eRotate180
    If d = 3 Then apin.Orientation = eRotate270
    apin.Designator = Fld(L, 1)
    apin.Name = Fld(L, 2)
    apin.Electrical = PinType(Fld(L, 7))
    apin.ShowName = (FI(L, 8) = 0)
    apin.ShowDesignator = (FI(L, 8) = 0)
    SetOwner apin
    SchComponent.AddSchObject(apin)
End Sub

Function SymbolExists(name)
    Dim CurrentLib, it, c
    SymbolExists = False
    Set CurrentLib = SchServer.GetCurrentSchDocument
    Set it = CurrentLib.SchLibIterator_Create
    it.AddFilter_ObjectSet(MkSet(eSchComponent))
    Set c = it.FirstSchObject
    Do While Not (c Is Nothing)
        If c.LibReference = name Then SymbolExists = True
        Set c = it.NextSchObject
    Loop
    CurrentLib.SchIterator_Destroy(it)
End Function

Function FindSymbol(name)
    Dim CurrentLib, it, c
    Set FindSymbol = Nothing
    Set CurrentLib = SchServer.GetCurrentSchDocument
    Set it = CurrentLib.SchLibIterator_Create
    it.AddFilter_ObjectSet(MkSet(eSchComponent))
    Set c = it.FirstSchObject
    Do While Not (c Is Nothing)
        If c.LibReference = name Then
            Set FindSymbol = c
            Exit Do
        End If
        Set c = it.NextSchObject
    Loop
    CurrentLib.SchIterator_Destroy(it)
End Function

Sub AssignFootprint(PcbLibPath, ModelName)
    Dim Model
    Set Model = SchComponent.AddSchImplementation
    Model.ClearAllDatafileLinks
    Model.MapAsString = ""
    Model.ModelName = ModelName
    Model.ModelType = "PCBLIB"
    Model.AddDataFileLink ModelName, PcbLibPath, "PCBLIB"
    Model.IsCurrent = True
End Sub

' ---------------------------------------------------------------- import one part
Function ImportPart(partFile)
    Dim fso, f, lines, i, L, tag, root, libName, PcbLibPath, SchLibPath
    Dim PcbLibDoc, SchLibDoc, PCBLib, footprint, SchLib, addFP, addSym, partName, fpName, stepRel, stepLine, oldFP, oldSym
    ImportPart = False
    Set fso = CreateObject("Scripting.FileSystemObject")
    Set f = fso.OpenTextFile(partFile, 1)
    lines = Split(f.ReadAll, vbCrLf)
    f.Close

    root = "" : libName = "" : partName = "" : fpName = "" : stepRel = ""
    For i = 0 To UBound(lines)
        L = lines(i)
        Select Case Fld(L, 0)
            Case "LIB": libName = Fld(L, 1) : root = Fld(L, 2)
            Case "SYM": partName = Fld(L, 1)
            Case "FP": fpName = Fld(L, 1)
            Case "STEP": stepRel = Fld(L, 1) : stepLine = L
        End Select
    Next
    If partName = "" Then
        MsgBox fso.GetFileName(partFile) & " is not a PinNPad part file.", vbSystemModal, "PinNPad Loader"
        Exit Function
    End If
    LastPart = partName
    LogStep "---- " & partName & "  (" & partFile & ")"

    ' libraries: from the settings, or the PinNPad library folder
    PcbLibPath = Trim(txt_PcbLib.Text)
    SchLibPath = Trim(txt_SchLib.Text)
    If PcbLibPath = "" Then PcbLibPath = root & "\" & libName & ".PcbLib"
    If SchLibPath = "" Then SchLibPath = root & "\" & libName & ".SchLib"
    If Not fso.FileExists(PcbLibPath) Or Not fso.FileExists(SchLibPath) Then
        MsgBox "Library not found:" & vbCrLf & PcbLibPath & vbCrLf & SchLibPath & vbCrLf & vbCrLf & _
               "Create them once (File > New > Library) or choose your libraries in Settings.", vbSystemModal, "PinNPad Loader"
        Exit Function
    End If

    ' ---- footprint + 3D
    Msg "Adding footprint " & fpName & " ..."
    LogStep "open PcbLib " & PcbLibPath
    PcbLibDoc = Client.OpenDocument("PcbLib", PcbLibPath)
    Client.ShowDocument(PcbLibDoc)
    Set PCBLib = PCBServer.GetCurrentPCBLibrary
    If PCBLib Is Nothing Then
        MsgBox "Could not open " & PcbLibPath, vbSystemModal, "PinNPad Loader"
        Exit Function
    End If
    addFP = Not FootprintExists(PCBLib, fpName)
    oldFP = Empty
    If Not addFP And chk_Replace.Checked Then
        ' update: add the new footprint first, remove the old one afterwards (a library can't be empty)
        oldFP = FindFootprint(PCBLib, fpName)
        If Not IsEmpty(oldFP) Then addFP = True
    End If
    LogStep "footprint exists: " & (Not addFP)
    If addFP Then
        Set footprint = PCBLib.CreateNewComponent
        PCBLib.CurrentComponent = footprint
        For i = 0 To UBound(lines)
            L = lines(i)
            Select Case Fld(L, 0)
                Case "FP"
                    footprint.Name = Fld(L, 1)
                    footprint.Description = Fld(L, 2)
                    footprint.Height = UM(FI(L, 3))
                Case "PAD": AddPad footprint, L
                Case "PADPOLY": AddPolyPad footprint, L
                Case "LINE": AddLine footprint, L
                Case "CIRC": AddCircle footprint, L
                Case "KEEP": AddKeepout footprint, L
            End Select
        Next
        LogStep "pads and lines added"
        If RegionErrors > 0 Then
            MsgBox "Some pads of " & fpName & " have a special shape (ring, arc or polygon). Altium did not accept " & _
                "their copper shapes, so only a small round pad was placed for them. Please draw that copper in the " & _
                "PcbLib, and report it with your Altium version (details in %TEMP%\PinNPad_Loader.log).", vbSystemModal, "PinNPad Loader"
            RegionErrors = 0
        End If
        If stepRel <> "" Then AddStep PCBLib, footprint, root & "\" & stepRel, stepLine
        LogStep "3D step done"
        If Not IsEmpty(oldFP) Then
            On Error Resume Next
            PCBLib.RemoveComponent(oldFP)
            If Err.Number <> 0 Then LogStep "could not remove old footprint: " & Err.Description Else LogStep "old footprint replaced"
            Err.Clear
            On Error GoTo 0
            PCBLib.CurrentComponent = footprint
        End If
        PCBServer.PostProcess
        PcbLibDoc.DoFileSave("PcbLib")
    ElseIf stepRel <> "" Then
        ' footprint already in the library: add the 3D model if it has none
        footprint = FindFootprint(PCBLib, fpName)
        If Not IsEmpty(footprint) Then
            If CountBodies(footprint) = 0 Then
                PCBLib.CurrentComponent = footprint
                AddStep PCBLib, footprint, root & "\" & stepRel, stepLine
                PCBServer.PostProcess
                PcbLibDoc.DoFileSave("PcbLib")
            End If
        End If
    End If

    ' ---- symbol
    Msg "Adding symbol " & partName & " ..."
    LogStep "footprint saved; open SchLib " & SchLibPath
    SchLibDoc = Client.OpenDocument("SchLib", SchLibPath)
    Client.ShowDocument(SchLibDoc)
    Set SchLib = SchServer.GetCurrentSchDocument
    If SchLib Is Nothing Then
        MsgBox "Could not open " & SchLibPath, vbSystemModal, "PinNPad Loader"
        Exit Function
    End If
    addSym = Not SymbolExists(partName)
    Set oldSym = Nothing
    If Not addSym And chk_Replace.Checked Then
        Set oldSym = FindSymbol(partName)
        If Not (oldSym Is Nothing) Then addSym = True
    End If
    If addSym Then
        SymColor = RGB(128, 0, 0)
        Set SchComponent = SchServer.SchObjectFactory(eSchComponent, eCreate_Default)
        SchComponent.CurrentPartID = 1
        SchComponent.DisplayMode = 0
        For i = 0 To UBound(lines)
            L = lines(i)
            tag = Fld(L, 0)
            Select Case tag
                Case "SYM"
                    SchComponent.LibReference = Fld(L, 1)
                    SchComponent.ComponentDescription = Fld(L, 2)
                    SchComponent.Designator.Text = Fld(L, 3) & "?"
                    SchComponent.Comment.Text = Fld(L, 1)
                Case "SPART"
                    On Error Resume Next
                    SchComponent.PartCount = FI(L, 2)
                    On Error GoTo 0
                    SchComponent.CurrentPartID = FI(L, 1)
                Case "SRECT": SymRect L
                Case "SLINE": SymLine L
                Case "STRI": SymTri L
                Case "STEXT": SymText L
                Case "SARC": SymArc L
                Case "SDOT": SymDot L
                Case "SPIN": SymPin L
                Case "SCOLOR": SymColor = RGB(FI(L, 1), FI(L, 2), FI(L, 3))
                Case "PARAM": SymParam L
            End Select
        Next
        SchComponent.CurrentPartID = 1
        AssignFootprint PcbLibPath, fpName
        SchLib.AddSchComponent(SchComponent)
        If Not (oldSym Is Nothing) Then
            On Error Resume Next
            SchLib.RemoveSchComponent(oldSym)
            If Err.Number <> 0 Then LogStep "could not remove old symbol: " & Err.Description Else LogStep "old symbol replaced"
            Err.Clear
            On Error GoTo 0
        End If
        SchServer.RobotManager.SendMessage nil, c_BroadCast, SCHM_PrimitiveRegistration, SchComponent.I_ObjectAddress
        SchLib.GraphicallyInvalidate
        SchLibDoc.DoFileSave("SchLib")
    End If
    LogStep "symbol done"

    ' ---- done: move the part file out of the queue
    If Not fso.FolderExists(fso.GetParentFolderName(partFile) & "\done") Then fso.CreateFolder(fso.GetParentFolderName(partFile) & "\done")
    On Error Resume Next
    If fso.FileExists(fso.GetParentFolderName(partFile) & "\done\" & fso.GetFileName(partFile)) Then fso.DeleteFile(fso.GetParentFolderName(partFile) & "\done\" & fso.GetFileName(partFile))
    fso.MoveFile partFile, fso.GetParentFolderName(partFile) & "\done\"
    On Error GoTo 0

    If Not addFP And Not addSym Then Msg partName & " is already in your libraries. Tick 'Replace parts' to update it."
    ImportPart = True
    Set fso = Nothing
End Function

Sub PlaceInSchematic(partName, SchLibPath)
    LogStep "placing " & partName & " on the schematic"
    Dim CurrentSCH, ObjectHandle, CurrentSheet
    If SchDocFile = "" Then Exit Sub
    CurrentSCH = Client.OpenDocument("SCH", SchDocFile)
    Client.ShowDocument(CurrentSCH)
    Set ObjectHandle = SchServer.LoadComponentFromLibrary(partName, SchLibPath)
    If ObjectHandle Is Nothing Then Exit Sub
    Set CurrentSheet = SchServer.GetCurrentSchDocument
    CurrentSheet.AddSchObject(ObjectHandle)
    ObjectHandle.MoveToXY 0, 0
    ObjectHandle.SetState_Orientation 0
    CurrentSheet.GraphicallyInvalidate
    Set ObjectHandle = Nothing
End Sub

Sub RememberSchematic()
    Dim CurrentSheet
    SchDocFile = ""
    If Not chk_Place.Checked Then Exit Sub
    Client.StartServer("SCH")
    Set CurrentSheet = SchServer.GetCurrentSchDocument
    If CurrentSheet Is Nothing Then Exit Sub
    If UCase(Right(CurrentSheet.GetState_DocumentName, 7)) = ".SCHDOC" Then SchDocFile = CurrentSheet.GetState_DocumentName
End Sub

Sub AddFiles(fileList)
    Dim i, ok, schLibPath, fso, KeepMsg
    Set fso = CreateObject("Scripting.FileSystemObject")
    RememberSchematic
    If chk_Place.Checked And SchDocFile = "" Then
        MsgBox "Open (click into) the schematic sheet first, then click Add to design." & vbCrLf & _
               "Or untick 'Place on schematic' to only add the part to your libraries.", vbSystemModal, "PinNPad Loader"
        Exit Sub
    End If
    Busy = True
    Screen.Cursor = crHourglass
    ok = 0
    For i = 0 To UBound(fileList)
        If fileList(i) <> "" Then
            If ImportPart(fileList(i)) Then ok = ok + 1
        End If
    Next
    Screen.Cursor = crDefault
    Busy = False
    If ok > 0 And chk_Place.Checked And UBound(fileList) = 0 Then
        schLibPath = Trim(txt_SchLib.Text)
        If schLibPath = "" Then schLibPath = DefaultSchLib(fileList(0))
        PlaceInSchematic LastPart, schLibPath
        Msg LastPart & " added. It is at the bottom-left of your schematic: drag it into place."
    ElseIf ok > 0 Then
        Msg ok & " part(s) added to your libraries."
    End If
    KeepMsg = lbl_Message.Caption
    RefreshList
    If ok > 0 Then Msg KeepMsg
End Sub

Function DefaultSchLib(partFile)
    ' fallback used only when no SchLib is set: read LIB line again
    Dim fso, f, lines, i
    DefaultSchLib = ""
    Set fso = CreateObject("Scripting.FileSystemObject")
    If Not fso.FileExists(partFile) Then
        partFile = fso.GetParentFolderName(partFile) & "\done\" & fso.GetFileName(partFile)
    End If
    If Not fso.FileExists(partFile) Then Exit Function
    Set f = fso.OpenTextFile(partFile, 1)
    lines = Split(f.ReadAll, vbCrLf)
    f.Close
    For i = 0 To UBound(lines)
        If Fld(lines(i), 0) = "LIB" Then DefaultSchLib = Fld(lines(i), 2) & "\" & Fld(lines(i), 1) & ".SchLib"
    Next
End Function

' ---------------------------------------------------------------- form events
Sub Form1Show(Sender)
    Form1.Caption = "PinNPad Loader " & LOADER_VERSION
    LoadSettings
    If LibFolder() = "" Then Msg "Set the library folder in Settings (stored in PinNPad_config.ini)."
    RefreshList
End Sub

Sub btn_RefreshClick(Sender)
    RefreshList
End Sub

Sub btn_AddClick(Sender)
    Dim one(0)
    If lst_Parts.ItemIndex < 0 Or PartCount = 0 Then
        Msg "Select a part in the list first."
        Exit Sub
    End If
    one(0) = PartFiles(lst_Parts.ItemIndex)
    AddFiles one
End Sub

Sub lst_PartsDblClick(Sender)
    btn_AddClick Sender
End Sub

Sub btn_AddAllClick(Sender)
    Dim arr(), i
    If PartCount = 0 Then Exit Sub
    ReDim arr(PartCount - 1)
    For i = 0 To PartCount - 1
        arr(i) = PartFiles(i)
    Next
    chk_Place.Checked = False
    AddFiles arr
End Sub

Sub btn_OpenClick(Sender)
    Dim one(0)
    OpenDialog1.Filter = "PinNPad part (*.ppart;*.lgp)|*.ppart;*.lgp"
    OpenDialog1.InitialDir = QueueFolder()
    If OpenDialog1.Execute Then
        one(0) = OpenDialog1.FileName
        AddFiles one
    End If
End Sub

Sub btn_StudioClick(Sender)
    ' Start Studio through Explorer, so it does not run inside Altium's script process
    ' (Altium can end child processes, which stopped Studio in the middle of an extraction).
    ' The console window stays open and shows Studio's messages and errors.
    ' Exe release: "PinNPad Studio.exe" next to the Altium Loader folder. Source version: scripts\start_studio.bat
    Dim exe, bat, sh, fso
    Set fso = CreateObject("Scripting.FileSystemObject")
    exe = RootDir() & "\PinNPad Studio.exe"
    bat = RootDir() & "\scripts\start_studio.bat"
    Set sh = CreateObject("WScript.Shell")
    If fso.FileExists(exe) Then
        sh.Run "explorer.exe """ & exe & """", 1, False
    ElseIf fso.FileExists(bat) Then
        sh.Run "explorer.exe """ & bat & """", 1, False
    Else
        MsgBox "PinNPad Studio was not found in:" & vbCrLf & RootDir() & vbCrLf & vbCrLf & "Start PinNPad Studio once from that folder so it can update this path.", vbSystemModal, "PinNPad Loader"
    End If
End Sub

Sub btn_QueueClick(Sender)
    Dim sa, folder
    Set sa = CreateObject("Shell.Application")
    Set folder = sa.BrowseForFolder(0, "Choose the PinNPad library folder (e.g. D:\PCB\Library\PinNPad):", 0, 0)
    If Not (folder Is Nothing) Then
        txt_Queue.Text = folder.Items.Item.Path
        SaveSettings
        RefreshList
    End If
End Sub

Sub btn_SchLibClick(Sender)
    OpenDialog1.Filter = "Schematic Library (*.SchLib)|*.SchLib"
    OpenDialog1.InitialDir = ""
    If OpenDialog1.Execute Then
        txt_SchLib.Text = OpenDialog1.FileName
        SaveSettings
    End If
End Sub

Sub btn_PcbLibClick(Sender)
    OpenDialog1.Filter = "PCB Library (*.PcbLib)|*.PcbLib"
    OpenDialog1.InitialDir = ""
    If OpenDialog1.Execute Then
        txt_PcbLib.Text = OpenDialog1.FileName
        SaveSettings
    End If
End Sub

Sub chk_PlaceClick(Sender)
    SaveSettings
End Sub

Sub btn_CloseClick(Sender)
    SaveSettings
    Form1.Close
End Sub

' ---------------------------------------------------------------- entry point
Sub ShowLoader
    Form1.Show()
End Sub
