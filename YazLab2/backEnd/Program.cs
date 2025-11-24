var builder = WebApplication.CreateBuilder(args);

// Gerekli servisler
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// --- İZİN AYARI (CORS) ---
builder.Services.AddCors(options =>
{
    options.AddPolicy("ReactIzni", policy =>
    {
        policy.AllowAnyOrigin()
            .AllowAnyMethod()
            .AllowAnyHeader();
    });
});

var app = builder.Build();

// Geliştirme modunda arayüz göster
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

// --- İZNİ AKTİF ET ---
app.UseCors("ReactIzni");
app.MapControllers();

try 
{
    Database.Baslat(); 
}
catch (Exception ex)
{
    Console.WriteLine($"--> Veritabanı hatası: {ex.Message}");
}


app.Run();