param (
    [string]$PrinterName,
    [string]$ZplString
)

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class RawPrinterHelper
{
    [StructLayout(LayoutKind.Sequential)]
    public struct PrinterDefaults
    {
        public IntPtr pDevMode;
        public IntPtr pDesiredAccess;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Auto)]
    public struct DOCINFO
    {
        [MarshalAs(UnmanagedType.LPWStr)]
        public string pDocName;
        [MarshalAs(UnmanagedType.LPWStr)]
        public string pOutputFile;
        [MarshalAs(UnmanagedType.LPWStr)]
        public string pDatatype;
    }

    [DllImport("winspool.drv", SetLastError = true, CharSet = CharSet.Auto)]
    public static extern bool OpenPrinter(string szPrinter, ref IntPtr hPrinter, ref PrinterDefaults pd);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true, CharSet = CharSet.Auto)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, ref DOCINFO pDocInfo);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, byte[] pBytes, int dwCount, out int dwWritten);

    public static bool SendStringToPrinter(string printerName, string zpl)
    {
        IntPtr hPrinter = IntPtr.Zero;
        PrinterDefaults pd = new PrinterDefaults();
        DOCINFO di = new DOCINFO();
        di.pDocName = "ZPL Print Job";
        di.pDatatype = "RAW";
        di.pOutputFile = null;

        if (!OpenPrinter(printerName, ref hPrinter, ref pd))
        {
            return false;
        }

        if (!StartDocPrinter(hPrinter, 1, ref di))
        {
            ClosePrinter(hPrinter);
            return false;
        }

        byte[] bytes = Encoding.ASCII.GetBytes(zpl);
        int bytesWritten = 0;

        bool success = WritePrinter(hPrinter, bytes, bytes.Length, out bytesWritten);

        EndDocPrinter(hPrinter);
        ClosePrinter(hPrinter);

        return success;
    }
}
"@

# Llama a la función con el nombre de impresora y el string ZPL
$result = [RawPrinterHelper]::SendStringToPrinter($PrinterName, $ZplString)

if ($result) {
    Write-Output "SUCCESS"
} else {
    Write-Output "FAILURE"
    exit 1
}