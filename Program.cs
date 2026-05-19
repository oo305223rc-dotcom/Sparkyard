using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    WebRootPath = "."
});

var app = builder.Build();
var rootProvider = new PhysicalFileProvider(app.Environment.ContentRootPath);

app.UseDefaultFiles(new DefaultFilesOptions
{
    FileProvider = rootProvider
});

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = rootProvider
});

app.MapFallbackToFile("index.html", new StaticFileOptions
{
    FileProvider = rootProvider
});

app.Run();
