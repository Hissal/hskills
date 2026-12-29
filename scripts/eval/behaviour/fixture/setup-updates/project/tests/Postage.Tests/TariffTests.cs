using Postage;
using Xunit;

public sealed class TariffTests
{
    [Fact]
    public void PartKilosRoundUp() => Assert.Equal(4.10m, Tariff.AmountFor(new Parcel(1200, Zone.National, false)));

    [Fact]
    public void SignedForAddsItsFee() => Assert.Equal(2.95m, Tariff.AmountFor(new Parcel(400, Zone.Local, true)));
}
