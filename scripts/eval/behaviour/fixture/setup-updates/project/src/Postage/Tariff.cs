namespace Postage;

public enum Zone { Local, National, Abroad }

public sealed record Parcel(int Grams, Zone Zone, bool SignedFor);

public static class Tariff
{
    public static decimal AmountFor(Parcel parcel)
    {
        var perKilo = parcel.Zone switch { Zone.Local => 1.20m, Zone.National => 2.05m, _ => 6.40m };
        var kilos = Math.Ceiling(parcel.Grams / 1000m);
        return kilos * perKilo + (parcel.SignedFor ? 1.75m : 0m);
    }
}
