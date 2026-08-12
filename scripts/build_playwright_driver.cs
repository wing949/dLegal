using System;
using System.Diagnostics;
using System.IO;

class Program {
    static void Main(string[] args) {
        ProcessStartInfo psi = new ProcessStartInfo();
        psi.FileName = "cmd.exe";

        // Find playwright cli.js in local node_modules or AppData
        string localCli = @"c:\Users\TVCHUONG\Desktop\AI\01_Legal\node_modules\playwright-core\cli.js";
        string argStr = string.Join(" ", args);

        psi.Arguments = "/c node \"" + localCli + "\" " + argStr;
        psi.UseShellExecute = false;
        psi.RedirectStandardInput = true;
        psi.RedirectStandardOutput = true;
        psi.RedirectStandardError = true;
        psi.CreateNoWindow = true;

        using (Process p = Process.Start(psi)) {
            var stdoutTask = p.StandardOutput.BaseStream.CopyToAsync(Console.OpenStandardOutput());
            var stderrTask = p.StandardError.BaseStream.CopyToAsync(Console.OpenStandardError());
            var stdinTask = Console.OpenStandardInput().CopyToAsync(p.StandardInput.BaseStream);

            p.WaitForExit();
            System.Threading.Tasks.Task.WaitAll(stdoutTask, stderrTask);
            Environment.Exit(p.ExitCode);
        }
    }
}
